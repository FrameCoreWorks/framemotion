# Your own sound for one film

You can write a film's music and effects yourself, note by note and sound by sound, the way you write an engine for one film ([your own engine](own-engine.md)). `sound.py` designs a track by rule from seeded choices: quick and safe, but its melody is a random walk over four chords and its effects do not know what the picture shows. Here every note, silence and impact is your decision, played by recorded instruments (CC0, fetched on demand, no account) and by sounds worked out from the picture's own numbers.

## Which way

| The film | Way |
| --- | --- |
| Quick job, music is a quiet bed under words | [`sound.py plan` and `mix`](motion-sound-design.md) |
| The design is nearly right | edit its recipe in the contract, then `mix` |
| Music or sound carries the film: launch, reel, logo, music-led motion, a drawn world with things that move and touch | **write a score** (this page) |
| A real object in close-up, a real place | recordings of it (SFX library, Open Assets), placed as sounds in the same score with `sound(at, audio)` |
| A finished song, sung vocals, a hyper-real voice | not from code: a CC0 track, the user's file, or a paid generator after the user's yes |

Say once, in the user's words, which way you take and what you cannot do: you do not hear the result.

## Before the first note

1. **Find the lead sound in the subject.** Try a proof with that part alone. A motor's pitch can carry acceleration, a breath can set the length of a line and a latch can finish the phrase. Bring in a bed only for what the lead cannot say.
2. **Choose who keeps time.** If bar lines should meet fixed cuts, run `python3 assets/motion-sound/score.py fit 2.4 5.2:logo 8 11.5:end` and check the offsets. A 4/4 bar lasts `240 / bpm` seconds. `Score(offset=...)` moves bar 1. For syncopation, let the accent pull against a steady pulse. For a physical action, use its actual contact times.
3. **Leave something unanswered.** Try the same phrase twice, dropping one attack the second time. Does the eye complete it? Restore it if the picture loses its cause.

```python
import sys; sys.path.insert(0, '<skill>/assets/motion-sound')
from score import *

film = Score(seconds=12, bpm=120, key='D major', space='hall')
piano = film.part('piano', 'grand-piano', level=0, room=.25)
piano.notes('1', 'A4:.5@.55 D5:.5 F#5:1@.7 E5:.5@.55 D5:.5 A5:1@.75 | B4:2@.6 _:2')
film.part('hat', 'hat', level=-12, pan=.3).steps('3-4', '..x...x...x...xo')
fx = film.part('fx', level=-6, room=.3)
fx.sound('5', strike('glass', force=.7), label='glass lands')
film.expect([(8.0, 'glass lands')]).silence('4.4.5', '5')
film.save_events('sound.json')
film.render('sound.wav', video='film.mp4', out='film-sound.mp4', tail=1)
```

[`score_example.py`](../assets/motion-sound/score_example.py) is a whole 18 s piece with the reasons beside the parts. Recorded instruments (103, from grand piano, harp and strings to trumpet, organ, congas and sleigh bells): `python3 assets/motion-sound/orchestra.py list [word]`. Designed ones, from [`voices.py`](../assets/motion-sound/voices.py): `string('nylon')` (also steel, muted, koto), `fm()` keys, bells and brass, `lead()`, `organ()`, and an electronic kit `kick() snare() clap() hat() tom() rim()`; in `score.py` `analog()`, `bass()`, `sub()`, `choir()`. The notation and every option are in the docstrings of [`score.py`](../assets/motion-sound/score.py).

## Writing music that is not a loop

- **A motif of 3 to 6 notes** with one memorable leap and one held note. Sing its rhythm in your head: if every note has the same length it is not a motif yet.
- **Repeat, then change.** State it, repeat it with a new ending, move it to another chord, break it to its first two notes, bring it back fuller. The report's `same_as_the_bar_before` lists copied bars; keep one only on purpose, for example when it lets the viewer spot a pattern in the picture.
- **Harmony moves by the nearest notes.** Keep shared notes, move the others by a step. Add a colour note (2nd, 7th, 9th) and leave out the fifth when it gets thick. Below C3 use only a root, a fifth or an octave: thirds there turn to mud.
- **The bass is a second melody:** root on the strong beat, then a step or a fifth that leads to the next chord.
- **Parts answer each other.** When the melody holds a note, another part moves; when it moves, they wait. At most three things ask for attention at once.
- **Arrange by adding and taking away** every two to four bars. A new section needs a joint: a swell placed by its peak (`hit('7', align='peak')`), a two-beat fill, or a gap.
- **End it.** Try a final chord for resolution, a dry stop on a decision or a sound still decaying after the picture rests. Use `tail` for a fade. Play a loop twice across its join and listen for a doubled attack or gap.
- **Under a voice or text to read:** no melody in the words' time, fewer middle notes, the lead comes back in the pauses. `film.words([(1.2, 3.8), (5, 7.4)])` lowers all instruments there by 5 dB (effects stay) and the report names the lead notes that still talk over the words: move those.
- **For an edit in FrameCut:** its `sound-cues` command gives the cuts, titles, words and gaps in seconds; `render(..., split=True)` writes music and effects as two files for its two buses.

### Take the phrase from the action

If two parts move at different rates, let one musical phrase run at both speeds. Here a chain moves 24 links past a 12-tooth and a 24-tooth sprocket. A quarter turn takes three links on one, six on the other. The upper phrase comes home twice, the lower one once. Give the opening to the picture.

```python
from score import strike

def wheel_music(film, contacts):
    def bell(hz, length, velocity, seed):
        return strike('steel', hz=hz, force=velocity, seed=435, hit=seed % 41, damp=.18, seconds=length)

    for name, step, pan, notes in [('small', 3, -.32, ['D5', 'A4', 'E5', 'D5']),
                                  ('large', 6, .32, ['D4', 'A3', 'E4', 'D4'])]:
        part = film.part(name, bell, level=-5, pan=pan, room=.22, human=0)
        for i, frame in enumerate(contacts[step - 1::step]):
            end = i % 4 == 3
            part.hit(frame / film.fps, note=notes[i % 4], velocity=.8 if end else .62,
                     length=.68 if end else .28, label='quarter ' + str(i + 1))
```

In a fresh 9 s score at 60 fps try `wheel_music(film, [*range(45, 376, 15), 405])` before rendering. Supply the actual crossing frames from the drawing, starting with **the first link moved**. Omit the starting pose. Listen for the returns at 3.5 and 6.75 s, then move the twelfth crossing and check that both parts follow it. Compare with the melody muted. Keep space for quieter contact sounds and check the encoded peaks.

### Play it, do not type it

Right notes at one strength sound like a ringtone. This is what a player adds, and how to write it:

| A player | You write |
| --- | --- |
| lets a phrase grow and fall | `@.4~.85` on a note: the strength glides until the next `@`; peaks on the note that arrives, then `@.85~.5` |
| takes a line in one bow or breath | `(A4:1 C5 F5:2)`: strings, winds and brass only start the first note; new bow where a singer would breathe |
| swells inside a held note | `move('force', [('1', .3), ('2.3', 1), ('3', .5)])` on strings, winds, pads: louder and brighter together; `move('level')` only turns a knob |
| leans on some notes | `!` accent, `^` rolled chord, `hold` above 1 sings, below 1 dances |
| shares one feel with the band | `Score(groove='lazy')` for hip-hop and lo-fi, `shuffle`, `pushed` (drive, funk), `broken`; `swing=.1` to `.2` for loose eighths. One groove for all parts; hits that meet the picture stay exact |
| slows before the end | `film.tempo([('1', 88), ('6', 88), ('7', 66)])` before the first note; every place, also the picture's, then follows |
| sounds like a band, not electro | recorded `kick snare side-stick hat hat-open cymbal`, `double-bass-pizz` and `upright-piano`, all in one `space='room'` (kit `room=.16` to `.3`); ghost notes `o` and `.` between the hits, `human=5` to `14` on everyone. The designed `kick() snare() hat()`, `bass()` and `fm()` are for electronic music |
| is not a machine | `human` in ms: 5 to 12 for players, 0 for the kick and for hits on the picture; repeated notes change takes by themselves |

Bowed and blown notes are started early by themselves, so they are heard on the beat, not after it.

## Sound from the picture's numbers

Compute the motion once and give the same numbers to the picture and the sound. Then nothing has to be matched by hand, and a change of timing changes both.

### A bar the picture can play

Run this short offline example in the project with `assets/motion-sound` on `PYTHONPATH`. One score supplies both the sound and [the striker's motion](engine-building.md#a-struck-bar). The principle of using one source for both comes from the National Film Board's account of [Norman McLaren's Synchromy](https://www.nfb.ca/film/synchromy/).

```python
from score import Score, strike

film = Score(seconds=3, fps=30, bpm=100, key='D major', space='room')
def bar(hz, length, velocity, seed):
    return strike('steel', force=velocity, hz=hz, on='wood', seed=201, hit=seed % 31, seconds=length)

bars = film.part('Bars', bar, human=0)
for frame, strength in [(18, .94), (40, .48), (66, .82)]:
    bars.hit(frame / film.fps, note='D4', velocity=strength, length=.7)
film.save_events('sound.json')
film.render('bars.wav', tail=.2)
```

Move the middle note four frames later or play it harder. Export again. Its approach and reply should change together. Other parts can stay entirely off screen. When the picture leads instead, take contact times and speeds from its `events` or simulation.

| In the picture | Sound |
| --- | --- |
| Something touches something | `strike(material, force, size, on=surface)`: `force` from impact speed divided by the fastest one; `size` 2 is an octave lower; one object keeps one `seed`, `hit=i` counts its contacts |
| Rolls | `roll(curve(speed, fps), 'steel', on='wood', turns=...)` |
| Dragged, drawn, opened | `slide(curve(speed, fps), 'cardboard', rough=.6)` |
| Flies past, a camera move | `air(curve(speed, fps), size)`: the loudest moment falls on the fastest frame by itself |
| Many small things (rain, sparks, beads, keys) | `grains(rate, make)` |
| Moves across the frame, goes away | `pan` as an array; `far(x, distance)` and more `room` |
| Tuned objects (bars, glasses) | `hz=midi_hz(midi('D5'))`, in the key of the music |
| Tension, a turn back | `riser(seconds, tone=...)` with `align='end'`, `backwards(x)` |
| Weight under a hit | `hit('steel', weight=.9, hz=...)` with `align='peak'`: air pulled in, a click, the material, a body, a boom and a tail in one piece; or your own layers: a drum recording + `sub()` + the material |

Whole events are in [`foley.py`](../assets/motion-sound/foley.py): `from foley import *`.

| Happens | Call |
| --- | --- |
| Water | `drop(size, seed=n)` (a new seed for every drop, uneven gaps), `pour(flow, vessel=.12)` (height in metres; its colour moves as it fills), `splash(force)`. In a close-up of real footage take a recording and let it follow the picture: `from recorded import follow, events`; `follow('pour.flac', flow)` lays its texture along your curve (also rain, fire, crowds), `events('drops.flac')` cuts out its single sounds to place on your moments. Files: the user's own or Open Assets, CC0 first, never committed |
| Breaks, tears, folds | `shatter('glass', force)` or `ceramic`, `tear(.5)`, `crumple(speed, 'paper')` (card, foil, plastic, leaves), `cloth(speed)` |
| Small mechanisms | `mechanism('shutter')`: button, key, toggle, latch, lock, shutter, stamp, ratchet; `clatter('steel', force, size)` for one contact without a pitch |
| Machines | `motor(speed, 'electric')`, `engine`, `car`, `fan`; `creak(speed)`, `spark(.6)` |
| Passes the camera | `passing(motor(3, 'car'), 2.4, speed=25)`: Doppler, distance and side in one |
| Weather and places (quiet beds, −22 to −30) | `rain(8, on='roof')`, `wind(8)`, `sea(12)`, `fire(8)`, `room(8)` |
| Steps of a drawn figure | `walk(times, 'wood')`, `step('snow')`: take the times from the feet |

`speed` and `flow` take the picture's own curve, or seconds. A pitchless contact (a shard, a pebble, a switch) is `clatter`; a thing that sings (a glass, a bar, a bell) is `strike`. If a small mechanical sound comes out as "ding", you used the wrong one.

Materials: steel, glass, ceramic, wood, stone, plastic, rubber, cardboard, skin. A new material is one line in `MATERIALS` copied into the project's file: its partials, how long it rings, how long a contact lasts. The values come from physics and were partly tuned against a local sound-recognition model, not measured from objects.

Do not sound everything. One sound for the action the eye follows, small ones for its consequences, nothing for decoration. The strongest effect is `silence(start, end)` before the hit: it stops the reverb too.

### Leave the tap clear

A latch clicks and a curtain opens. Starting `cloth(.8)` with the click gives the cloth full speed even at rest. That burst can sound like a second impact. Keep the snap for a break. For a release, let the click come through first.

Supply one number at each frame boundary, such as the left edge of the curtain **before** camera motion. Use at least two positions. The synth normalises each brush. Choose the same positive `full_speed` in drawing units per second for related gestures so the slower one plays more quietly.

```python
import numpy as np
from foley import cloth
from matter import curve
from score import Score, strike

def rustle(positions, fps, full_speed, weight=.5, seed=1):
    speed = curve(np.abs(np.diff(np.asarray(positions, float))) * fps, fps)
    level = min(1, speed.max() / full_speed)
    return cloth(speed, weight=weight, seed=seed) * level

# 48 intervals, 49 positions. Replace with the edge from the picture.
u = np.linspace(0, 1, 49)
edge = 44 * u ** 2 * (3 - 2 * u)
brush = rustle(edge, 60, full_speed=82.5)
film = Score(seconds=2, fps=60)
fx = film.part('Curtain', level=-10)
fx.sound(.5, strike('wood', force=.8), label='latch')
fx.sound(.5, brush, gain=-4, label='release')
```

Render with `film.render('curtain.wav')`. Check the click alone, then both. If the camera pulls back, mute its rush of air. Which version lets the gesture and the tune come through? For unpictured atmosphere, a duration can be enough for `speed` or `flow`.

## The mix

- `level` is what is heard: 0 for the lead, each part is first brought to one loudness. Usual places: bass and kick −3, second voice −5, pads −9, small percussion −10 to −12, effects −6 to −10 (for placed sounds `level` is the peak).
- One shared `space` for the film; near things get little `room`, far things more. Bass and kick almost none. `booth`, `room`, `plate`, `hall`, `cathedral`.
- Cut what a part does not need: `low=` 110 for a lead, 200 to 300 for pads and plucks, 3000 for hats. Make room with `duck('kick')` instead of turning everything up.
- Pan small percussion and second voices to the sides; lead, bass, kick and the main hit stay in the middle.
- Move something slowly in every section: a filter (`move('high', ...)`), a level, an opening width.

## Listening by numbers, since you cannot hear

1. `render()` prints a report. Read it: `heard_db_under_the_loudest` (is the lead first?), `balance_percent` (bass above about 60% or air near 0 is a mix fault), `outside_the_key` (each one on purpose?), `outside_the_range`, `nearly_gone_on_a_phone_db` (a bass in this list needs `drive=.3` or a voice an octave up), `mono_changes_level_db` (below −3 a wide part disappears on one speaker), `level_each_half_second_db` against your energy curve, `picture` (distance to each expected moment, from the placing, not measured from the file), `played_by_a_stand_in` (a recording could not be fetched: say so).
2. Look at it: `ffmpeg -i sound.wav -lavfi showspectrumpic=s=1400x500:scale=log:fscale=log out.png`. Sections must differ to the eye; a solid block from start to end is a wall of sound.
3. Measure the finished MP4 with [`listen.py critique` and `sync`](../assets/sound-listen/README.md): −14 LUFS, peak below −1 dB. That is the check of the hits in the real file.
4. **A second ear without a listener:** Earshot (`assets/sound-listen/README.md`) can say what an isolated effect resembles: render it alone, ask `match effect.wav "glass breaking" --alts "a bell" "a drum hit"`. If the honest alternative wins, change the sound, not the question. It judges resemblance, not beauty or naturalness: it passed a pour and drops that a listener called electronic. For a sound people know by heart (water, fire, steps), put its spectrogram beside a real recording (Open Assets) and compare how long single events last, how many there are and where their energy lies.
5. Correct at most two or three things, render again, compare the reports. More rounds without a listener rarely help.
6. **Give the user a short listening sample early** (10 to 20 s, the fullest place) and ask one thing: what sounds good and what sounds fake. Say that nobody has listened yet.

## What this cannot do

- No sung vocals, no speech, no convincing electric guitar, no guitar alone in the open, no exact copy of a known track or artist (nor should it).
- Solo strings, saxophone and long wind lines give themselves away, slurred or not; sections, piano, harp, mallets, plucks and drums do not. Short notes hide more than long ones.
- Read by the local model, the rain, wind, sea, fire, pour, paper, breaking, engine, creak, switch and keys resemble the real thing; a big splash, a door lock, cloth and footsteps do not yet. Those four, animals and crowds: only in drawn worlds, or take a recording (Open Assets).
- The first render downloads the notes it uses (often 50 to 300 MB for a full arrangement, 0.1 to 5 MB each) into `~/.cache/framemotion`; tell the user before a large one. Offline, designed sounds stand in.
- An 18 s piece with 18 parts takes about 20 s to render. Draft with fewer seconds or parts.
- The recordings are CC0 (VCSL and VSCO 2 Community Edition), so the film needs no credit and no licence. Never commit them to a project's repository.
