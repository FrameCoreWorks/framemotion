# The word does what it says

A reel in which every board is one verb, and a control everybody knows does to the picture what the verb means. Nothing has to be explained: the viewer reads the word and sees it happen within a second. Good for a service, an app, a feature list or a studio reel that has no footage. The [gesture kit](../assets/gesture-kit/README.md) builds such a reel from a list: words, acts and colours go into one JSON file, and the picture, the transitions, the beat and every touch sound come out of it. Use the kit first; write a scene by hand only for a gesture it does not have, and then add it as an act.

```bash
cd assets/gesture-kit
python3 gestures.py acts                                 # the 100 acts, what each says and does
python3 gestures.py plan film.json                       # check it, times on the beat, hard-to-read colours
python3 gestures.py frames film.json frames              # look at it before any render
python3 gestures.py render film.json film.mp4 --size 540 # preview with sound
```

Trigger: two reels the owner sent on 2026-12-24 with "learn this" and "make it a universal base for any reel". The mechanism was studied; their words, screens, icons and brand were not copied, and a film should not reuse the examples' words either.

## Choose the pairs first

Write the brief's verbs in one column and, beside each, what a hand does and what changes for the whole frame. A pair is good when the board still makes sense with the sound off and the word covered.

The kit's acts are marked with their names. The first table is the way of thinking, with the frame's way out; the second is the rest of the kit.

| Verb | Control | What it does to the word | What it does to the frame (the way out) |
| --- | --- | --- | --- |
| press, start, order (`press`) | a key | the word is the key: it dips, squashes, springs back | a ring runs out from the key and leaves the next scene behind it |
| switch on, change (`switch`) | a toggle | letters turn over one after another | light opens from the thumb: dark becomes light |
| look closer, find, check (`zoom`) | a lens | it reads the small word piece by piece | the lens grows until its inside is the whole picture |
| join, meet, book together (`join`) | two drops | each carries half of the word | they melt into one body and the next scene opens where they met |
| turn, tune, change direction (`turn`) | a knob | the word goes round with the scale | the whole picture turns with the knob |
| choose, our offer (`pick`) | a drum of words behind a glass bar | the choice stops in the bar and lights up | the bar grows into the next picture |
| cut, save, half price (`cut`) | a glass wheel | the word is sliced and its halves slip | the halves open like a door |
| multiply, share, more (`multiply`) | a drop that divides | one row becomes three, then the whole frame | the drops run together again and open |
| fill, charge, raise, more (`level`) | liquid in a glass | the letters change colour where it covers them | it runs over and floods the frame |
| before and after, instead of (`compare`) | a glass bar with a handle | one word gives way to the other | the bar carries the new world across |
| ask, write, order by message (`type`) | a text field with a button | the message is typed letter by letter | the next scene opens from the button that sent it |
| a price, a result, a year (`count`) | a counter behind glass | digits roll and stop from left to right | opens from the number |
| done, included, three reasons (`check`) | boxes | three lines are ticked, one a beat | opens from the last box |
| soon, start, last chance (`countdown`) | a ring that empties | three, two, one | the ring opens |
| new, surprise, launch (`pop`) | a bubble | it is blown up in three breaths | it bursts and the next scene is behind it |
| next, forget, no more (`swipe`) | the picture itself | it goes with the picture | the whole frame is a card, thrown aside |
| unlock, access, yours (`unlock`) | a padlock | it is the padlock's body | the shackle springs, it lights up and opens |
| a claim, a price, a date (`say`) | none, or a glass caption | lines come one after another | opens from the middle |
| brighten, reveal | a brightness slider | the word turns from light to dark as the scene burns out | white is the next background |

| Verb or meaning | Act | What happens |
| --- | --- | --- |
| slide, start, move on, confirm | `slide` | a knob is dragged along its track and the way lights up |
| focus, notice, capture, photo | `focus` | camera marks hunt and lock on the word, the shutter fires and the shot drops out |
| record, film, live, on air | `record` | the red button turns into a square and the clock runs |
| play, watch, listen, begin | `play` | play becomes pause, the bar runs and the letters move with the beat |
| like, love, favourite, thank you | `like` | two taps fill a glass heart and throw off small ones |
| rate, reviews, quality, best | `rate` | a finger lights five stars |
| news, reminder, do not miss, an offer | `notify` | a message drops in, its bell rings, a tap opens it |
| ask, talk, support, question and answer | `chat` | a bubble asks, three dots wait, the answer lights up |
| bigger, enlarge, zoom, expand | `stretch` | two fingers pull the word large |
| add, put in, save, move, to the basket | `drag` | a chip with the word is picked up and dropped into its place |
| download, ready, almost there, progress | `load` | a bar loads in fits and starts and curls into a tick |
| add, more, another one, a quantity | `add` | plus is pressed three times and the number climbs |
| adjust, fit, mix, set, tailor-made | `tune` | three sliders are set and the crooked word comes right |
| refresh, again, renew, update | `refresh` | pulled down, let go, it spins and comes back fresh |
| hold, confirm, safe, it is you | `hold` | a finger stays down until its print is read |
| three words in a row: fast, simple, yours | `tap` | every touch sends a ring and brings the next word |
| louder, stronger, faster, music | `louder` | bars jump and the word grows with every beat until it leaves the frame |
| pay, buy, checkout, a price | `pay` | a card is held over the reader and it is paid |
| connect, plug in, power, energy | `plug` | a plug goes into its socket and current runs through the letters |
| attract, customers, collect, together | `magnet` | scattered letters fly to the magnet and form the word |
| build, create, step by step, put together | `build` | every letter is a glass block that drops into place |
| send, share, invite, go | `send` | a paper plane shoots off and leaves a trail |
| find us, here, visit, delivery, a place | `pin` | a pin drops on the map and the ground answers with rings |
| now, on time, 24 h, save time | `clock` | the hands race round and stop on the hour |
| departures, a change, a date, a city | `flap` | a departure board turns its tiles until the word stands |
| grow, results, sales, up | `chart` | bars grow on the beat, the last lights up and an arrow follows |
| one push, effect, chain, start it | `domino` | the letters are dominoes and go over one after another |
| approved, guaranteed, sold out, original | `stamp` | a stamp comes down and leaves the word as its mark |
| goal, precisely, aim, hit | `target` | an arrow stands shaking in the middle of the target |
| open and closed, sold and available, a shop | `hang` | a sign on its string swings round to its other side |
| scan, check, analyse, a code | `scan` | dots become letters where a line of light has read them |
| the other side, a question and its answer, a secret | `flip` | the whole picture turns over like a card |
| discover, look underneath, a new page, uncover | `peel` | a corner curls and the sheet is pulled off the next scene |
| break, no limits, enough, breakthrough | `shatter` | three knocks and the picture breaks like glass |
| clean, clear, see, fresh | `wipe` | a hand wipes the frost off the word |
| find, discover, on stage, the premiere | `spotlight` | a lamp looks for the word in the dark, then the light goes on |
| instead of, no more, an old price and a new one, a correction | `strike` | the old word is crossed out and the right one takes its place |
| important, remember, the key point | `mark` | a marker runs behind the word |
| open, unpack, show what is inside, fashion | `zip` | a zip runs down through the picture and it falls open |
| forget, vanish, light as air, the past | `blow` | the word turns to dust and the wind takes it |
| tear off, end, a ticket, away with it | `tear` | the picture is paper and is torn across |
| invite, write to us, news in a letter | `envelope` | a sealed envelope opens and the letter with the word rises out of it |
| a present, a surprise, a bonus | `gift` | the lid with the bow flies off and the word jumps out in light and confetti |
| welcome, come in, we are open | `doors` | two doors swing open and there is light behind them |
| an idea, now I see, a solution | `bulb` | a bulb lights up and its rays go out |
| a wish, a birthday, an evening | `candle` | a candle burns, is blown out and smokes |
| coffee, a break, good morning | `cup` | coffee is poured, the cup fills and steams |
| dinner is served, the menu, a premiere | `cloche` | the cover is lifted off the word on the plate |
| cheers, congratulations, an anniversary | `toast` | two glasses meet and ring |
| protection, insurance, calm | `umbrella` | an umbrella opens and the rain runs off it |
| time flies, the last days, patience | `hourglass` | the glass is turned over and the sand runs |
| a date, a day, save the date | `calendar` | two pages are torn off until the right day stands |
| opening, a first day, a new place | `ribbon` | scissors take the ribbon between their blades, cut it, and its ends fall |
| excuses, old habits, no more of this | `bin` | the word is crumpled and thrown into the bin |
| energy, charged, full power | `battery` | four cells fill one after another, then a bolt |
| faster, performance, full speed | `gauge` | the needle jumps to the top of the dial and the arc fills behind it |
| quality over price, what matters more | `scales` | one word outweighs the other |
| start, launch, take off | `rocket` | a rocket lights up and leaves the picture |
| lightness, relief, a party | `balloon` | a balloon takes the word off the ground |
| it fits, together, a partnership | `puzzle` | the last of four jigsaw pieces is turned and pressed in |
| step by step, a plan, progress | `steps` | a ball climbs the stairs to the flag, one a beat |
| save, earn, a deposit | `coin` | a coin drops into a money pig |
| strength, support, we carry it | `lift` | the word takes a barbell and lifts it |
| grow, nature, a beginning | `sprout` | a seedling comes up and opens its leaves |
| good morning, a new day, hope | `sunrise` | the sun rises over the horizon |
| it works, a process, a team | `gears` | two wheels catch and turn together |
| go, ready, green light | `traffic` | red, amber, green |
| sign, a contract, done by hand | `signature` | a pen signs on the line |
| sing along, a chorus, a rhyme | `sing` | a ball hops from word to word in time |
| refresh, colour, a renovation | `paint` | a roller lays a coat of paint under the word |
| on its way, delivery, a trip | `route` | a van drives the dashed way to its pin |
| call us, talk, we answer | `call` | the phone rings, a finger answers, the time runs |
| say it, a podcast, a voice | `voice` | the microphone hears the word and the wave moves |
| a memory, a moment, a photo | `polaroid` | a camera flashes and the picture slides out and appears |
| vote, choose, your opinion | `poll` | a tap, and two bars show who leads |
| follow, join, subscribe | `follow` | the button is tapped and says so |
| silence, peace, focus | `mute` | the waves die and the speaker is crossed out |
| celebrate, a new year, a record | `fireworks` | three rockets burst in three colours over the word |
| we repair, sorry, care | `mend` | a plaster closes the broken heart |
| clearly, see better, understand | `glasses` | glasses are put on and the word gets sharp |

Many verbs have two or three acts. Take the one whose object belongs to the subject: a shop sells with `hang`, `pay` and `stamp`, an app with `slide`, `notify` and `load`, a studio with `focus`, `record` and `spotlight`, a café with `cup`, `cloche` and `doors`, an invitation with `envelope`, `calendar` and `toast`. An act whose object has nothing to do with the subject is decoration.

Three to five boards for a message, eight to ten when the variety is the message. Alternate light and dark, calm and full: after two boards with a control in the middle, one that moves the whole frame (`turn`, `cut`, `multiply`, `level`). Put `level` where the next world is clearly lighter or darker, or its liquid is not seen. Use a big one (`shatter`, `peel`, `zip`, `tear`, `flip`, `turn`) once or twice in a film, where the thought turns. Never the same control twice; the same material (one glass, one light, one type) on all of them, so that it stays one film. On a plain ground (`"plain": true`) everything stands on one white: dark things and dark type, and a strong colour only at the moment of the gesture. Take it for a clean product look, for text-heavy reels and whenever the user asks for white; there the acts alternate by their objects, not by light and dark worlds. Draw your own controls: no maker's status bar, icons, wallpaper or assistant ([brand-inspired requests](brand-inspired-requests.md)).

## With other engines

A gesture is the strongest seam between two engines: it says why the medium changes. The kit does it in both directions.

- **A gesture opens onto another engine's scene**: give a board the world `{"engine": id, "params": {...}, "from": seconds}`. With the act `scene` the engine plays alone for some beats; with any other act its picture moves behind the glass. "Where to?" is typed and sent, and the button opens onto the city map; a bar is pushed across and the rainy street becomes a camp fire ([the trip](../assets/gesture-kit/examples/trip.json)).
- **A few gesture boards inside a longer film** of other engines: a scene with the engine `word-gestures` in a [film plan](mixing-engines.md), with `boards` in its `params`.

Choose the first when the words lead, the second when a story leads and needs one or two verbs. For a beat whose word names a hand's action, a choice, a comparison, a number to land on or an answer to be written, propose a gesture yourself, also when nobody asked for "gestures"; when no word acts, leave the kit out. The five rules of [one film from several engines](mixing-engines.md) hold: at most three media in 15 s, and a quiet or dark part of the engine's picture behind the word.

## One board, about 2.5 s

1. **The word arrives** and is readable within 0.4 s (blur to sharp, one move).
2. **It is held still enough to read**, 1 to 1.5 s, while only the background drifts.
3. **The control gets ready**: 0.15 to 0.3 s of a small move the other way. Without it the gesture reads as a glitch.
4. **The gesture**, 0.1 to 0.2 s: the body stretches along its speed and gets thinner across it.
5. **The consequence** starts on the contact frame, not after it, and swings once past its end.
6. **The way out is the consequence**, never a separate transition. Carry one object over the cut (the toggle's thumb becomes the lens).

The word is large at the moment of the gesture or right after it. Letters cut by glass are fine while something moves over them; in every hold the word is whole.

## The film

- **60 frames a second** for gestures and type; with 25 fps footage behind them 50, so that the footage stays even ([why](../assets/gesture-kit/README.md#the-frame-rate), and [how the rate of a film is chosen](frame-rate.md)).
- **About two seconds a word, on the beat**: every touch falls on a beat, and the kit counts a longer word or line longer.
- **The ending pays off the whole film** (`sign`): the music leaves for one beat, the name or logo grows in clear, empty glass, and then the colours the viewer has just been through are poured into it. An end card that only appears throws the build-up away.
- **A sliced price must still read as that price**: the kit's halves slip little on purpose; look at the frames after a `cut` with digits.

## Glass that is glass

A blurred card with a white border is not glass. What the eye checks, in the order it matters:

- **The rim turns the picture over.** The middle leaves it almost alone (magnify 1.02 to 1.05, a lens 1.6 to 2); in the outer band the sample point runs quickly inwards, so lines behind bend, fold and mirror. In the kit this is `bend()`: one power curve of the distance to the edge.
- **Something must lie behind it.** On a flat colour glass is invisible. Give the background large shapes with clear edges that drift slowly.
- **Colours separate only at the rim**: sample red, green and blue with 7 % different strength.
- **Light has a side**: a thin line on the edge that is strong where the edge faces the light and opposite to it, weak elsewhere, and a soft shadow below.
- **A thin object has a thin rim**: no more than about a third of its half height, or the rim mirrors the words inside.
- **Liquid** is a smooth union of distance fields. The melt distance is large (100 to 130 px) while bodies touch or part and goes back to nothing afterwards; two bodies that keep overlapping keep a bump, so replace them by one body when they have calmed down.

Everything is drawn in one shader from distance fields; words are one alpha picture, sampled through the glass. Blur of the word is a coarser mip level, so focus pulls are free.

## Sound

Give the sound the picture's own moments: the kit's picture and sound read the same `acts.json`. One small mechanical contact on the frame of the gesture, air that follows the speed of what travels, one short tuned note for the consequence; in the letters' turn, one tiny tick each. The music is a plain beat that changes chord with every board, drops out before the name and comes back when the colour lands; the controls stay in front of it ([your own sound](own-sound.md)). For a client's track set `bpm` to it and take the touches alone with `sound --effects`.

## Check before showing

- Frames at each gesture: 3 before, the contact, 3 after. The contact frame must show the change beginning.
- Every hold: the whole word, inside the text safe area, no mirrored letters in a rim.
- Cover the words and ask whether each control still says the verb. If two boards could swap their gestures, the pairs are weak.
