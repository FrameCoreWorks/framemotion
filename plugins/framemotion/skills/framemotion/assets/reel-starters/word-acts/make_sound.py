"""The sound of the Word Acts starter: every gesture is heard on the frame where it is felt.

    python3 make_sound.py film.mp4 film-sound.mp4

The moments are read from T in index.html, so a new timing moves the picture and the sound together.
"""
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / 'motion-sound'))
import numpy as np  # noqa: E402
from foley import *  # noqa: E402,F403
from score import *  # noqa: E402,F403

block = re.search(r'const T = \{(.*?)\};', (HERE / 'index.html').read_text(), re.S).group(1)
T = {k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', block)}


def swell(seconds_, peak):
    """The speed of a move that starts slowly, is fastest at `peak` (0 to 1) and stops."""
    u = np.linspace(0, 1, max(2, int(seconds_ * 60)))
    return curve(np.where(u < peak, (u / peak) ** 2, ((1 - u) / (1 - peak)) ** 1.5), 60)


film = Score(seconds=T['dur'], bpm=120, key='D major', space='room')

# A quiet pulse that gives the gestures a floor; it leaves before each big moment.
pulse = film.part('pulse', kick(tune=48, length=0.3, click=0.12), level=-5, room=0.03)
pulse.steps('1-6', 'x.......x.......')
ticks = film.part('ticks', 'hat', level=-19, pan=0.3, room=0.1, low=3000)
ticks.steps('2-6', '..x...x...x...x.')
pad = film.part('pad', analog(cutoff=900, sweep=0.2, attack=0.5, release=0.8), level=-13, room=0.3, low=110)
pad.notes('1', '[D4 A4]:4@.5 | [B3 F#4]:4@.5 | [G3 D4 B4]:4@.55 | [A3 E4 C#5]:4@.6 | [G3 D4 B4]:4@.55 | [D4 A4 F#5]:4@.6 | [D4 A4 F#5]:2@.4')
bell = film.part('bell', fm(ratio=2.0, index=0.9, decay=1.6), level=-10, room=0.35)

fx = film.part('fx', level=-3, room=0.12)
# Press: down is a dull click, up is a brighter one, and the ring travels out.
fx.sound(T['press'], mechanism('button', force=0.9, size=1.4), label='key down')
fx.sound(T['release'], mechanism('key', force=0.7), label='key up', gain=-3)
fx.sound(T['release'], air(swell(0.7, 0.45), 1.6), label='ring', gain=-7)
bell.notes(T['release'], '[D5 A5]:1@.6')
# Switch: a latch, and the light has a note.
fx.sound(T['snap'], mechanism('toggle', force=1.0, size=1.3), label='switch')
fx.sound(T['snap'], air(swell(0.55, 0.4), 1.2), label='light opens', gain=-9)
bell.notes(T['snap'], '[F#5 B5]:1@.7')
for i in range(7):  # the letters turn over one after another
    fx.sound(T['snap'] + 0.13 + 0.035 * i, clatter('plastic', 0.25, 0.5, seed=i), pan=-0.3 + 0.1 * i, gain=-15)
# Look closer: glass slides over the word, then opens.
fx.sound(T['lift'], air(swell(0.6, 0.5), 0.8), label='lens lifts', gain=-11)
fx.sound(T['glide'], slide(swell(T['fill'] - T['glide'] - 0.18, 0.5), 'glass', rough=0.15), label='lens glides', gain=-13)
fx.sound(T['fill'], air(swell(0.65, 0.7), 2.4), label='lens opens', gain=-4)
bell.notes(T['fill'] + 0.5, '[G5 D6]:1.5@.7')
# Join: two drops, one body; then one drop falls out.
fx.sound(T['meet'] - 0.55, air(swell(0.55, 0.8), 0.9), label='drops come', gain=-9)
fx.sound(T['meet'], drop(2.2, seed=3), label='drops meet', gain=-1)
fx.sound(T['meet'] + 0.09, drop(1.3, seed=8), gain=-7)
bell.notes(T['meet'], '[B4 G5]:1@.7')
fx.sound(T['pinch'], drop(2.6, seed=5), label='drop falls', gain=-3)
fx.sound(T['pinch'] + 0.42, hit('glass', weight=0.55, size=1.6, pull=0.2, tail=1.6, hz=midi_hz(midi('D4'))), align='peak', label='card lands', gain=-2)
bell.notes(T['pinch'] + 0.42, 'A5:.25@.5 D6:.25@.6 F#6:2@.75')

film.silence(T['meet'] - 0.12, T['meet'])
film.expect([(T['press'], 'key down'), (T['snap'], 'switch'), (T['meet'], 'drops meet'), (T['pinch'] + 0.42, 'card lands')])
if __name__ == '__main__':
    video, out = (sys.argv + [None, None])[1:3]
    film.render(str(pathlib.Path(out or 'sound.wav').with_suffix('.wav')), video=video, out=out, tail=0)
