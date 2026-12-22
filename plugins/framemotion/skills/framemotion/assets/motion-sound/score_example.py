"""A whole score for one 18 s film: light electronic music with a recorded piano, for `score.py`. A model of the way of
writing, not a track to reuse: write new notes for a new film.

    python score_example.py [output name]     # writes <name>.wav and <name>.json (every note, for the picture)

Bars of 2 s: 1-2 the piano alone states the melody, 3-4 drums, bass and plucks come in and the melody varies, 5-6 they
leave and the vibraphone answers, 7-8 everything returns fuller, bar 9 lands on the closing title and rings out.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from score import *  # noqa: E402,F403

OUT = sys.argv[1] if len(sys.argv) > 1 else 'score-example'
film = Score(seconds=18, bpm=120, key='D major', seed=4, space='hall')

# The melody: a four-note climb answered by a fall. The picture's dot jumps on these notes, higher for higher.
piano = film.part('piano', 'grand-piano', level=0, room=.22, width=.8, low=110)
piano.notes('1', 'A4:.5@.55 D5:.5 F#5:1@.7 E5:.5@.55 D5:.5 A5:1@.75 | B4:.5@.55 D5:.5 F#5:1@.68 E5:.5@.55 C#5:.5 B4:1@.6', hold=1.3)
piano.notes('3', 'A4:.5@.6 D5:.5 F#5:1@.75 E5:.5@.6 D5:.5 A5:1@.8 | B4:.5@.6 D5:.5 G5:1@.75 F#5:.5@.6 E5:.5 D5:1@.65', hold=1.2)
piano.notes('5', '[D4 F#4 B4]:2^@.5 [E4 G4 B4]:2^@.55 | [E4 A4 C#5]:3^@.6 _:1')
piano.notes('7', 'A4:.5@.7 D5:.5 F#5:1@.85 E5:.5@.65 D5:.5 A5:1@.9 | B5:.5@.8 A5:.5 F#5:1@.8 E5:1@.75 _:1', hold=1.2)
piano.notes('9', '[D3 A3 D4 F#4 E5]:4^@.75', hold=1.1)
left = film.part('piano-low', 'grand-piano', level=-6, room=.2, width=.6, low=60)
left.notes('1', '[D3 A3]:4@.4 | [B2 F#3]:4', hold=1.05)
left.notes('9', 'D2:4@.6', hold=1.1)

# Harmony: held chords with close voices; the filter opens towards bar 7 and closes at the end.
pad = film.part('pad', analog(1100, sweep=.4, settle=1.2, voices=7, detune=11, attack=.7, decay=4, sustain=.85, release=.5), level=-9, room=.5, low=220, width=1.2)
pad.notes('2', '[B3 D4 F#4 A4]:4@.6 | [D4 F#4 A4 E5]:4 | [G3 B3 D4 F#4]:4 | [B3 D4 F#4]:2 [G3 B3 D4]:2 | [A3 C#4 E4]:4 | '
          '[D4 F#4 A4 E5]:4 | [G3 B3 D4 A4]:2 [A3 C#4 E4]:2 | [D4 F#4 A4 E5]:4')
pad.move('high', [('1', 900), ('3', 1800), ('5', 1300), ('7', 5200), ('9', 5200), ('9.4', 1200)])
bottom = film.part('bass', bass(.6, .7, .45), level=-3, room=.02, width=.2)
bottom.notes('3', 'D2:.75@.8 D2:.75@.6 D3:.5@.6 A2:1@.7 C#2:.5@.5 D2:.5@.7 | G2:.75@.8 G2:.75@.6 D3:.5 G2:1@.7 A2:1@.7', hold=.85)
bottom.notes('7', 'D2:.75@.9 D2:.75@.7 D3:.5@.7 A2:1@.8 F#2:1@.8 | G2:.75@.9 G2:.75@.7 D3:.5 A2:1@.9 A2:.5@.8 _:.5 | D2:3@.9', hold=.85)

# A second voice in the gaps of the melody.
pluck = film.part('pluck', analog(1500, sweep=2.2, settle=.07, resonance=.6, voices=3, detune=6, attack=.002, decay=.18, sustain=0, release=.05), level=-5, pan=.25, room=.3, low=300, echo=(.75, .45, .45))
pluck.notes('3', 'D5:.5@.5 A5:.5@.7 F#5:.5@.4 E6:.5@.75 D5:.5@.4 A5:.5@.6 F#5:.25@.4 A5:.25@.5 D6:.5@.7 | '
            'G5:.5@.5 D6:.5@.7 B5:.5@.4 F#6:.5@.75 G5:.5@.4 D6:.5@.6 A5:.25@.4 B5:.25 D6:.5@.7', hold=.8)
pluck.notes('7', 'D5:.25@.5 A5 F#5@.7 E6 D6@.5 A5 F#5@.8 A5 D5@.5 A5 F#5@.7 E6 F#6@.5 D6 A5@.8 F#5 | '
            'G5:.25@.5 D6 B5@.7 F#6 G5@.5 D6 B5@.8 F#6 A5@.6 E6 C#6@.7 A6@.8 _:1', hold=.8)
vibes = film.part('vibes', 'vibraphone', level=-3, room=.45, pan=-.2)
vibes.notes('5', '_:2 F#5:.5@.5 G5:.5 B5:1 | C#6:.5@.6 B5:.5 A5:1 E5:1 _:1', hold=1.5)
vibes.notes('9', '_:.5 A5:.5@.5 D6:.5 E6:.5 A6:2@.6', hold=2)

# Drums: a designed low end under a recorded skin; the pattern changes every second bar.
kick, skin = film.part('kick', sub(1.6, .028), level=-3, room=.03, human=0), film.part('kick-skin', 'cajon-low', level=-8, room=.08, human=0)
for bars, pattern in (('3-4', 'X.......x...x...'), ('7-8', 'X...x...X...x.x.')):
    kick.steps(bars, pattern, note='E1', velocity=.8)
    skin.steps(bars, pattern)
kick.hit('9', 1, note='D1', length=.5)
snare = film.part('snare', 'cajon-slap', level=-4, room=.22)
snare.steps('3-4', '....x.......x..o ....x..o....x...').steps('7-8', '....X.......X..o ....X..o....X.oo', .8)
film.part('clap', 'clap', level=-8, room=.35).steps('7-8', '....x.......x...', .8)
shaker = film.part('shaker', 'shaker', level=-10, pan=-.35, room=.1, low=2500)
shaker.steps('3-4', 'xoxoxoxoxoxoxoxo', .7).steps('7-8', 'XoxoXoxoXoxoXoxo', .8)
film.part('hat', 'hat', level=-10, pan=.3, room=.1, low=3000).steps('7-8', '..x...x...x...xo', .6)

# Joints: a swell whose loudest moment meets each new section.
swell, ring = film.part('cymbal', 'cymbal-swell', level=-9, room=.3, low=400, width=1.2), film.part('ring', 'cymbal', level=-9, room=.3, low=500, width=1.2)
for bar, much in (('3', .5), ('7', .8), ('9', .8)):
    swell.hit(bar, much, align='peak')
    ring.hit(bar, much)
pad.duck('kick', 5, .16)

film.save_events(OUT + '.json')   # the picture reads these moments
film.render(OUT + '.wav', tail=1.6)
