# The word does what it says

A reel in which every board is one verb, and a control everybody knows does to the picture what the verb means. Nothing has to be explained: the viewer reads the word and sees it happen within a second. Good for a service, an app, a feature list or a studio reel that has no footage. The working example is the [word-acts starter](../assets/reel-starters/word-acts/index.html): real refracting glass, four gestures, four transitions, an end card.

Trigger: a reel the owner sent on 2026-12-24 with "learn this". The mechanism was studied; its words, screens, icons and brand were not copied, and a new film should not copy the starter's four words either.

## Choose the pairs first

Write the brief's verbs in one column and, beside each, what a hand does and what changes for the whole frame. A pair is good when the board still makes sense with the sound off and the word covered.

| Verb | Control | What it does to the word | What it does to the frame (the way out) |
| --- | --- | --- | --- |
| press, start, order | a key | the word is the key: it dips, squashes, springs back | a ring runs out from the key and leaves the next scene behind it |
| switch on, change | a toggle | letters turn over one after another | light opens from the thumb: dark becomes light |
| look closer, find, check | a lens | it reads the small word piece by piece | the lens grows until its inside is the whole picture |
| join, meet, book together | two drops | each carries half of the word | they melt into one body, and a drop falls out as the end card |
| louder, more, grow | a level slider | the filled part recolours the letters it covers; at the top the word pushes past the frame's sides | the last push carries the cut |
| record, focus, notice | a camera frame | the word comes into focus when the marks lock | the cut comes with the shutter |
| brighten, reveal | a brightness slider | the word turns from light to dark as the scene burns out | white is the next background |
| ask, write, order by message | a text field | the answer is typed, not the word | the field stretches down and the reply pinches off as a card |

Three to five boards. Never the same control twice; the same material (one glass, one light, one type) on all of them, so that it stays one film. Draw your own controls: no maker's status bar, icons, wallpaper or assistant ([brand-inspired requests](brand-inspired-requests.md)).

## One board, about 2.5 s

1. **The word arrives** and is readable within 0.4 s (blur to sharp, one move).
2. **It is held still enough to read**, 1 to 1.5 s, while only the background drifts.
3. **The control gets ready**: 0.15 to 0.3 s of a small move the other way. Without it the gesture reads as a glitch.
4. **The gesture**, 0.1 to 0.2 s: the body stretches along its speed and gets thinner across it.
5. **The consequence** starts on the contact frame, not after it, and swings once past its end.
6. **The way out is the consequence**, never a separate transition. Carry one object over the cut (the toggle's thumb becomes the lens).

The word is large at the moment of the gesture or right after it. Letters cut by glass are fine while something moves over them; in every hold the word is whole.

## Glass that is glass

A blurred card with a white border is not glass. What the eye checks, in the order it matters:

- **The rim turns the picture over.** The middle leaves it almost alone (magnify 1.02 to 1.05, a lens 1.6 to 2); in the outer band the sample point runs quickly inwards, so lines behind bend, fold and mirror. In the starter this is `bend()`: one power curve of the distance to the edge.
- **Something must lie behind it.** On a flat colour glass is invisible. Give the background large shapes with clear edges that drift slowly.
- **Colours separate only at the rim**: sample red, green and blue with 7 % different strength.
- **Light has a side**: a thin line on the edge that is strong where the edge faces the light and opposite to it, weak elsewhere, and a soft shadow below.
- **A thin object has a thin rim**: no more than about a third of its half height, or the rim mirrors the words inside.
- **Liquid** is a smooth union of distance fields. The melt distance is large (100 to 130 px) while bodies touch or part and goes back to nothing afterwards; two bodies that keep overlapping keep a bump, so replace them by one body when they have calmed down.

Everything is drawn in one shader from distance fields; words are one alpha picture, sampled through the glass. Blur of the word is a coarser mip level, so focus pulls are free.

## Sound

Give the sound the picture's own moments ([make_sound.py](../assets/reel-starters/word-acts/make_sound.py) reads `T` from the page). One small mechanical contact on the frame of the gesture, air that follows the speed of what travels, one short tuned note for the consequence; in the letters' turn, one tiny tick each. Music stays a quiet floor: in this kind of reel the controls are the instruments ([your own sound](own-sound.md)).

## Check before showing

- Frames at each gesture: 3 before, the contact, 3 after. The contact frame must show the change beginning.
- Every hold: the whole word, inside the text safe area, no mirrored letters in a rim.
- Cover the words and ask whether each control still says the verb. If two boards could swap their gestures, the pairs are weak.
