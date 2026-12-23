"""A real recording that follows your picture.

For a sound people know by heart (poured water, rain, fire, a crowd) in a close-up, code comes near and a recording is the
thing itself. A file has its own length and its own story, though; these two functions give it yours:

    follow('pour.flac', flow)       the recording's texture for exactly as long and as strongly as your curve says
    events('drops.flac')            its single sounds (drops, knocks, steps), cut clean, to place on the picture's moments

Take the file from the user or from Open Assets (public domain or CC0 first) and keep it out of the repository.
"""
import subprocess

import numpy as np

import matter
from synth import RATE, rng


def load(source):
    """One channel at 48 kHz, peak 1, from a file path or an array."""
    if isinstance(source, np.ndarray):
        x = source.astype(np.float64)
        x = x.mean(axis=1) if x.ndim == 2 else x
    else:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(source), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
        x = np.frombuffer(raw, '<f4').astype(np.float64)
    return x / (np.max(np.abs(x)) + 1e-9)


def _describe(x, hop):
    """Loudness and colour (12 bands) of every `hop` samples, in dB."""
    n, window = (len(x) - 2 * hop) // hop, np.hanning(2 * hop)
    power = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(x, 2 * hop)[::hop][:n] * window, axis=1)) ** 2
    freqs, edges = np.fft.rfftfreq(2 * hop, 1 / RATE), np.geomspace(150, 16000, 13)
    bands = np.stack([power[:, (freqs >= a) & (freqs < b)].sum(axis=1) for a, b in zip(edges, edges[1:])], axis=1)
    colour = 10 * np.log10(bands + 1e-9 * bands.max())
    total = bands.sum(axis=1)
    return 10 * np.log10(total + 1e-9 * total.max()), colour - colour.mean(axis=1, keepdims=True)


def follow(source, flow, seed=1, progress=None, piece=0.35, keep=0.6):
    """The recording's texture along `flow`: seconds, or a curve (one value per sample, 0 nothing, 1 the strongest).

    Pieces of `piece` seconds are laid with short crossfades; each is chosen where the recording is about as strong as the
    curve asks, sounds like what came just before, and was not used a moment ago. A strong flow so takes strong water, not
    turned-up weak water. `progress` 0-1 (a number or a curve) says which part of the recording's story to prefer, such as how
    full the glass is; by default it runs from the start to the end. `keep` 1 leaves loudness to the chosen pieces, 0 forces
    it to the curve."""
    x = load(source)
    v = matter.unit(np.ones(int(flow * RATE)) if np.isscalar(flow) else np.asarray(flow, float))
    n, r, hop = len(v), rng(seed), int(0.02 * RATE)
    loud, colour = _describe(x, hop)
    k, fade = max(4, int(piece * RATE / hop)), int(0.03 * RATE)
    if len(loud) < 2 * k + 6:
        raise ValueError(f'the recording is too short: {len(x) / RATE:.1f} s, at least {3 * piece:.1f} s are needed')
    enough = loud > np.percentile(loud, 90) - 22          # leave out the silence before and after
    whole = np.convolve(enough, np.ones(k), 'valid') == k
    starts = np.nonzero(whole[:len(loud) - k - 3])[0]
    if len(starts) < 3:
        raise ValueError('no steady part found in the recording: use events() for single sounds')
    mean = np.convolve(loud, np.ones(k) / k, 'valid')[starts]
    rank = np.argsort(np.argsort(mean)) / (len(starts) - 1)
    place = (starts - starts[0]) / max(1, starts[-1] - starts[0])
    out, used, last, at = np.zeros(n + int(2 * piece * RATE) + fade), np.zeros(len(starts)), None, 0
    ramp = np.sin(np.linspace(0, np.pi / 2, fade))
    while at < n:
        here = min(n - 1, at + k * hop // 2)
        story = at / n if progress is None else float(progress if np.isscalar(progress) else np.asarray(progress)[here])
        cost = 7 * np.abs(rank - v[here]) + 6 * np.abs(place - story) + 4 * used + r.uniform(0, 2, len(starts))
        if last is not None:
            cost += 0.6 * np.sqrt(((colour[starts] - colour[last]) ** 2).mean(axis=1)) + 0.35 * np.abs(loud[starts] - loud[last])
        best = int(np.argmin(cost))
        used = 0.8 * used + (np.abs(starts - starts[best]) < k // 2)
        length = max(3, int(k * r.uniform(0.7, 1))) * hop
        cut = x[starts[best] * hop:starts[best] * hop + length + fade].copy()
        cut[:fade] *= ramp
        cut[-fade:] *= ramp[::-1]
        out[at:at + len(cut)] += cut * 10 ** ((mean.max() - mean[best]) * (1 - keep) / 20)
        at, last = at + length, min(len(loud) - 1, starts[best] + length // hop)
    out = out[:n] * np.minimum(1, v * 4) * (1 - (1 - keep) * (1 - v))
    out[:240] *= np.linspace(0, 1, 240)
    out[-240:] *= np.linspace(1, 0, 240)
    return out / (np.max(np.abs(out)) + 1e-9)


def events(source, longest=0.6, above=14, most=60, together=0.2):
    """The single sounds of a recording, cleaned of its background, each a peak-1 array that starts just before its attack.
    `above`: how many dB over the background counts; sounds closer than `together` seconds stay one (a drop is two). Shuffle them with your seed and never play one twice in a row."""
    x = load(source)
    size = 1024
    window = np.sqrt(np.hanning(size + 1)[:-1])
    padded = np.concatenate([np.zeros(size), x, np.zeros(2 * size)])
    frames = np.fft.rfft(np.lib.stride_tricks.sliding_window_view(padded, size)[::size // 4] * window, axis=1)
    # The quiet quarter of the file is the background: take it away in every band.
    floor = np.percentile(np.abs(frames), 25, axis=0)
    gain = np.clip(1 - (2.2 * floor / (np.abs(frames) + 1e-9)) ** 2, 0.03, 1)
    clean = np.zeros(len(padded))
    for i, f in enumerate(np.fft.irfft(frames * gain, size, axis=1) * window):
        clean[i * size // 4:i * size // 4 + size] += f / 2
    clean = clean[size:size + len(x)]
    hop = 240
    level = np.sqrt((clean[:len(clean) // hop * hop].reshape(-1, hop) ** 2).mean(axis=1)) + 1e-7
    smooth = 20 * np.log10(level)
    ground = np.percentile(smooth, 40)
    floor_db = max(ground, smooth.max() - 45)
    found, i = [], 2
    while i < len(smooth) - 4 and len(found) < most:
        if smooth[i] > floor_db + above and smooth[i] >= smooth[i - 2] + 8:
            top = i + int(np.argmax(smooth[i:i + 6]))
            end = top + 2
            while end < len(smooth) and end - i < longest * RATE / hop and smooth[end] > smooth[top] - 38 and not (end > top + 8 and smooth[end] > smooth[end - 2] + 10):
                end += 1
            begin = i
            again = np.nonzero(smooth[end:min(len(smooth), top + int(together * RATE / hop))] > floor_db + above)[0]
            if len(again) and end - begin < longest * RATE / hop:
                end = min(len(smooth), end + int(again[-1]) + int(0.09 * RATE / hop))
            a = max(0, (begin - 1) * hop)
            cut = clean[a:end * hop].copy()
            tail = min(len(cut) // 3, 1920)
            cut[:96] *= np.linspace(0, 1, 96)
            cut[-tail:] *= np.linspace(1, 0, tail) ** 2
            found.append(cut / (np.max(np.abs(cut)) + 1e-9))
            i = end
        i += 1
    return found
