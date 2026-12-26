# Reel workflow

The standard order for every reel, ad or short motion film (owner decision 2026-11-13, version 2 on 2026-11-19). It applies on every route that renders (HyperFrames, the Python renderer, GSAP, Remotion, the Animate engine). A route with its own check-ins (the Animate engine's story, look and storyboard) maps them onto these stages; it does not skip one. Changes to this process apply from the next project, never in the middle of one.

## A team of three

One agent takes three roles: a **motion designer**, a **film editor** and a **composer and sound designer**. Each one checks every stage against their own list in the [quality loop](#quality-loop) before the user sees it.

The user sees four stages for acceptance, plus the final render on request. Everything in between (layers, sketches, stems, frame checks) is your own work, done one layer at a time ([layered work](layered-work.md)): layout and timing, typography, motion, depth and effects, colour, sound, control.

## The stages

### Stage 1. Idea and look (one package)

- **A supplied song or a named artist:** the [research of the song and the artist](song-and-artist.md) comes first and its sheet opens this package.
- **The hook** that stops the scroll in the first second.
- **The film in two sentences:** what happens, and what is different at the end ("this happens, so that changes"). Write them at the top of the plan and of the critic's `brief.md`. Each scene causes the next: if the scenes could be shuffled without loss, there is a list, not a film, so find the one change the film is about before planning shots. A brand film counts too: the product does something and something is different afterwards. Weigh other ideas briefly in your head; plan one.
- **Open topic: [the idea room](idea-room.md).** Clear the obvious, combine real parts of the brief, look from another side, and test the lead idea for a misreading without its explanation. After this stage, stage 3 and stage 4, [step aside](idea-room.md#5-step-aside) once.
- **The biggest doubt, settled small.** Name the one thing you are least sure will work (often where one thing turns into or meets another: a match cut, a morph, a logo forming, a product meeting a hand) and make the smallest test that settles it: the two sides next to each other as stills, or a clip of a second or two in the chosen runtime, looked at or measured. Write one line: what it confirmed or what it changed. Change the staging or the means, and keep the idea unless nothing makes it read. The test is your own; what the user sees of it is dressed as a key frame, never a raw proof ([process](workshop/process-and-render.md#order-of-work), rule 4).
- **Page or picture.** Beside every scene of the plan write two words. *Page*: words, cards or numbers laid out on a ground; *picture*: a thing or a place that is seen. *State*: something is shown; *event*: something happens to it. When more than about a third are pages or states, the film will look like a slide deck: change those scenes now, on paper. Usual repairs: the words are carried by the thing they name, the number is built out of what it counts, the card opens onto the place. A film made of type is the exception, and there every line must be an event.
- **A short scene plan with times.** The times must be firm: the music in stage 2 is composed to them, and the music's grid becomes the cut.
- **Two or three fully finished key frames (styleframes):** light, shadow, texture, typography and grain as they will look in the film. A key frame is the target; the build still goes layer by layer and reaches that look in layer 5.
- **The frame rate, chosen by you:** one sentence with the reason and the other option, from `menu.py cast` or `frame_rate.py` ([how it is chosen](frame-rate.md)). It is fixed when the user accepts this stage.
- **The music direction:** genre, tempo (BPM), mood and instruments, following the user's [music profile](#music-profile) when one exists.
- **Ask for one reference:** a reel or a track the user likes.
- **How many concepts.** An ad or showcase piece without a ready idea: two or three concepts, each with one key frame and a named "wow" (no flat shape-plus-headline ideas). A precise brief: exactly that one concept; extras only as a proposal. An open topic: two or three directions, each with one key frame.
- Shots last at least about 2 s with their effect: the entrance plus a hold of 1 to 1.5 s. Push in and hold; no zoom-out during a shot. When the asked length does not fit the plan, propose a longer one before building.

Nothing is built before the user accepts this stage. A direct, complete brief may approve it in the same message; say so in one line.

### Stage 2. Music (an MP3)

- **Full length, composed to the times of the plan,** with accents on the beats where scenes change.
- **Sound effects only sketched, or none yet.**
- **About −14 LUFS integrated, true peak below −1 dBTP,** measured on the MP3 itself.
- **Original music or CC0, never a library with Content ID** ([sound for reels](#sound-for-reels)). Real instrument timbres: compose in code and play the parts with recorded CC0 instruments ([where the music comes from](#where-the-music-comes-from)).
- **When in doubt, two variants.** Before the preview the user has listened to the music once (this MP3 is that sample).

The picture will be cut to this music: its bar and beat grid is the timing grid for every later stage.

### Stage 3. Contact sheet on the beats

- **At least three frames per scene,** at times taken from the grid of the accepted music (the beat a scene starts on, its peak, its last frame), plus a frame from the middle of every text entrance and exit, as one image shown in the chat window, not only saved to disk.
- **The workprint:** the sheet's frames cut over the accepted music on one clock, `python3 assets/motion-quality/film_gate.py workprint FRAMES --audio music.mp3 --out workprint.mp4` (each still named with its time in seconds, e.g. `003.50-hook.png`; the film is exactly as long as the music). It is the whole film, first frame to last, with the sound its moments depend on, at the lowest cost. Keep it unchanged: it is how you tell whether a later pass helped (`film_gate.py compare workprint.mp4 preview.mp4 --out sheet.png` puts the same moments side by side). Offer it to the user to watch; it is not a render.
- **Name the weakest scenes** yourself.
- **Check text on the sheet before showing it.** No letter may touch or cross the frame edge or leave the text safe zone (9:16, owner rule 2026-11-19: no text in the top 14% or the bottom 35%, margins at least 90 px; other content keeps the platform zone of the engine, top 240 and bottom 420 px). The Animate engine's bundled checker warns from its own zone, so for text also check the frames against 14% and 35% (on that route pass `review.safe = { top: 269, bottom: 672, right: 140 }` in the piece when it holds text only in the middle band): the Animate engine's `tools/textcheck.mjs` does it on its route; on other routes look at those frames at full size, not as thumbnails (owner test 2026-11-13: a headline cut at the top in the middle of its entrance looked fine on the sheet).

**Acceptance is the picture lock.** After it, scene lengths do not change. Changes at this stage are made to the frames, not to a video.

### Stage 4. Preview at 540p with sound

- **The full animation,** rendered as a real MP4 at 540p (540×960 for 9:16, 960×540 for 16:9, the same aspect for other formats) at the final frame rate, shown in the chat to watch or download. No HTML mock-up stands in for it.
- **Full sound effects on their frames and the final mix.**
- **The music or the animation may still change here,** inside the picture lock: the music's sound, instruments and mix may change on the same grid. A change to the grid (length, tempo, accents) goes back to stage 2 and then stage 3.
- **Gate the preview file:** `python3 assets/motion-quality/film_gate.py deliver preview.mp4 --duration S --size 540x960 --fps N` checks the encoded file itself: it decodes without errors, its length matches the plan to a frame, picture and sound start and end together, and the sound has headroom. Then compare it with the workprint at the cuts and the payoff moments: every moment the workprint had must still read, and better.
- **Measure the sound on the encoded preview MP4**, not on the WAV: AAC raises the true peak by up to about 2 dB (owner test 2026-11-13: −1.5 dBTP in the WAV became −0.8 in the MP4). Mux with `assets/motion-sound/sound.py` (`deliver` trims the master when the file passes the ceiling) or measure the MP4 with `assets/sound-listen/listen.py`; a mix built another way is limited to about −2 dBTP before encoding. The preview already meets the delivery level.
- **Corrections re-render only the changed part.** Render the changed frame range with the same settings, start and end on a board or cut boundary, splice it into the previous preview at those exact frames, and check the frames on both sides of each splice. Re-render the whole preview only when a change moves timing across the film.

### Stage 5. Render at 1080×1920

Only on the user's explicit request: the delivery size the brief asks for and the frame rate accepted in stage 1 (for example 1080×1920 at 30 fps), given as a download in the chat. Check the delivered file two ways before handing it over, because they answer different questions. By measurement: `film_gate.py deliver FILE --duration S --size WxH --fps N --source-audio master.wav` (decode, length, size, frame rate, picture and sound aligned, -14 LUFS and true peak below -1 dBTP after encoding; exit 1 on a failure). By eye: frames decoded from this same file (`critic.py packet FILE`) at the places the quality loop looked: the first and last frame, both sides of every cut, the fastest motion at full size and every small text. A tool's warning is a place to look; what you see there decides. Deliver the editable sources with the file and say what was checked and what was not: the sound is measured, not heard. When the user sends corrections to a delivered render, change the code and show the changed frame; render again only when asked.

**Why:** full resolution takes many times longer than 540p, so a full render before acceptance is lost time at every correction. A user who asks for the full render straight away gets it; say once that corrections will then cost a full render each.

## Rules for corrections

- **Collect the user's notes into one message per stage** and apply them all at once.
- **At most two rounds of the user's corrections per stage.** When a third is needed, go back to stage 1: the idea or the plan is wrong, not the details.
- **These rounds are the user's.** The rounds of the [quality loop](#quality-loop) are yours (at most two per stage) and are counted separately.
- **Every note from the user becomes a correction of an existing rule** in the user's own rule file (in the user's project folder, never in the plugin); notes about music go into the [music profile](#music-profile). A rule that holds for everyone reaches the plugin only through a normal change to this repository.
- **Changes to the process apply from the next project,** not during the current one.

## Quality loop

Before showing any stage, run the loop:

1. Make the stage.
2. Check it against the list of each profession below.
3. Fix only what did not pass, then let the [verifier](#blind-critic-and-verifier) judge each point.
4. At most two rounds per stage (owner approval 2026-12-03), each logged.

Run the checks in this order: the automatic checks with their thresholds first, then the [brief check](#quality-loop), then the briefed critic; after the fixes, the verifier.

If something still fails after two rounds, show the stage and name the weak spot plainly. When showing a stage, add one sentence: what the loop fixed and what the weakest spot is.

**The motion designer checks**

- Frame strips of every scene at 4 to 5 frames per second, in close-up: text whole and readable, nothing overlapping or passing through anything, hands, faces and poses logical. Run the automatic checks on every frame of the strip (`textcheck`, `motion-review`, `motion activity`); look at the strips as one grid per scene, and at full size only at text entrances and exits and at the cuts, so the loop stays affordable.
- Visible motion in every shot.
- Agreement with the key frame: light, texture, typography.
- Whether it looks more expensive than the previous reel (the [reel log](#reel-log)), and whether it is a different film: `film_gate.py siblings` on the key frames, before animating ([not the same film again](not-the-same-film.md)).

**The film editor checks**

- The film in two sentences shows in the frames, in an order that could not be shuffled: each scene grows out of the one before.
- Cuts and entrances land on the music's beats, to the frame.
- Every shot lasts long enough to read (at least about 2 s with its effect).
- The first second stops the scroll.
- Smooth transitions, and the first and last frame.

**The composer and sound designer checks** (by measurement, because the model cannot hear)

- About −14 LUFS integrated, true peak below −1 dBTP, no clipping, sound and picture of the same length (`film_gate.py deliver` on the encoded file, `listen.py measure` for the detail).
- The hits sit on the BPM grid (`listen.py sync`, `sound.py` timing status).
- Bass and treble balance (the spectrum from `listen.py measure`).
- Mono fold-down, as on a phone: downmix (`ffmpeg -i in.mp4 -af "pan=mono|c0=0.5*c0+0.5*c1" mono.wav`) and measure again; wide effects that vanish or a level drop of more than about 3 dB are findings.
- Comparison with the reference and with the user's music profile.

**The brief check** (after the automatic checks, before the briefed critic)

A pass that reads only the brief and the stage, as the client would: delivery format and size, length, logo, brand colours, required lines and everything the brief forbids. Any mismatch is a finding, however good the craft (a 9:16 reel for a brief that asked for 16:9 in 4K fails here). Show the stage only when the automatic checks and this check pass.

### Blind critic and verifier

Run both passes yourself by default and label them self-checks. Only after explicit team choice and crew cost approval may assigned isolated reviewers take separate roles. Keep the briefed craft check distinct from a first impression. For the latter, use only the existing uncaptioned frames or approved playback with no project access. Save what changed and the detail that showed it before revealing intent.

1. **Packet.** `python3 assets/motion-critic/critic.py packet STAGE.mp4 --brief brief.md --out review` cuts the frames from the rendered file itself (every 0.5 s, the last frame, and both sides of every detected cut, where text on text in a single frame hides), draws the safe zones on contact sheets and writes `CRITIC.md`: 9:16 text out of the top 14 % and the bottom 35 % and 90 px from the sides, elements without text out of the top 10 % and the bottom 20 %, letters at least 1/48 of the frame height. A plan that sets other zones for this job passes them with `--text-zone TOP,BOTTOM` and gives the reason. Stage 3 renders its contact-sheet frames to a short MP4 first.
2. **Briefed critic.** Inspect only the packet. Save `critic.json` inside it, copying its packet code: a score from 1 to 10 and numbered findings (time, error or warning, one plain sentence). Below 8 it names at least the three weakest spots.
3. **Fix** the findings in their own layers and render the changed part.
4. **Verifier.** Use fresh folders per round. Run `critic.py packet NEW.mp4 --brief brief.md --out verify --findings review/critic.json --same-timing` only for unchanged timing. After a recut replace that flag with `--at ID=SECONDS` for every finding. Leave uncertain mappings open. Inspect each listed window. In `verify/verifier.json` copy the packet code, score and record each observation as `fixed`, `partial`, `still_there` or `unverified`. Timing and sound still need playback.
5. **Record.** `critic.py record --stage N --video NEW.mp4 --critic review/critic.json --verifier verify/verifier.json --log critic/critic-log.jsonl` checks the current packet and refuses a missing verdict or third round. `pass` (every point fixed, score 8 or more): show the stage. `fix_again`: fix what is partial or still there and run a new verifier. `show_with_weak_spots`: show the stage and name what is still open.

With no findings, use the original video and omit `--verifier`. A score of 8 or more passes. Cost: about 150,000 to 250,000 tokens per reel for both reviewers at every stage (the 2026-11-30 test on one episode took about 142,000 tokens and found the weak opening the owner had named), so a very short simple job keeps the single craft critique of the skill instead, with the reason in the plan.

## Music profile

A short file in the user's project folder (for example `music-profile.md`), never in the plugin: liked and disliked genres, tempos, instruments and references, and every note the user has given about music, newest last. Read it in stage 1 and stage 2; add to it after each note. When none exists, create it after the first note about music. Template: [music profile](../templates/music-profile.md).

## Reel log

A short record in the user's project folder of the last reel: its key frames, the critic's and the verifier's scores (from `critic-log.md`) and its weakest spots. The motion designer compares the new reel with it ("more expensive than the previous reel"). When there is no log yet, start one with this reel.

## Layers inside the stages

Inside these stages the work goes one layer at a time (owner rule 2026-11-17): plan and blocking, typography, base motion, depth and polish, colour and look, sound, then detail control and QC of the exported file, with a frame check after each. Stage 1 carries layer 1 (and the key frames as stills), stage 2 is the music part of layer 6, stage 3 checks layers 2 and 3, stage 4 carries layers 4 to 6, and stage 5 is layer 7. See [layered work](layered-work.md).

## Rules that go with it

- Before showing any render, check its frames and its sound level, and say plainly what was not listened to.
- Paid generations (image, video, voice, music) only with the user's consent and the stated cost.
- A render queue, if the user has one, is the user's own environment; this workflow does not depend on it.

## Sound for reels

Platforms (Pinterest, YouTube, TikTok, Instagram, Facebook) detect other people's music automatically and can mute a film or file a claim (Content ID), even when the track has a free licence such as CC BY: labels register their catalogues in the detection systems. Example: "Pixelland" by Kevin MacLeod (CC BY 4.0) was muted by Pinterest (owner report 2026-11-13).

1. **Music: original or CC0, never a library with Content ID** ([where the music comes from](#where-the-music-comes-from)).
2. **Effects for real objects are recordings of that object** (a cup, a door, keys: CC0 recordings from the [SFX library](../assets/sfx-library/README.md) or Open Assets, laid on the frames with `place_sfx.py`); effects from code only for abstract accents (whooshes on graphics, UI blips, risers, hits on type).
3. **Someone else's track:** when the user wants one, warn them before using it that the platform may mute the film or file a claim; a licence alone does not guarantee that it will not.
4. **Level:** about −14 LUFS integrated, peak below −1 dB. Limit in numpy (the look-ahead limiter in `assets/motion-sound/synth.py`), not with FFmpeg's `alimiter`; measure the delivered file.

## Where the music comes from

In this order (owner rulings 2026-11-19: real instruments first, then code with real timbres, never Content ID libraries; a short sample to listen to before the preview):

1. **A CC0 recording with real instruments** when one fits the plan's times and mood (Open Assets, CC0 only, licence recorded in the asset ledger): cut it to the plan's grid with [`music_map.py` and `music_edit.py`](../assets/motion-sync/README.md#analysing-a-supplied-track) and put the scene changes on its beats.
2. **Composed in code, played by real instruments** (the usual stage 2 route, because it lands on the grid exactly). `sound.py plan` composes the parts to the plan's times; `--set lead=real-piano`, `--set pad=real-strings`, `--set bass=real-pizz-bass` (and the other instruments `samples.py list` shows: harp, marimba, glock, flute, cello) play them from recorded CC0 instruments. `sound.py mix` fetches only the instruments the recipe uses into a local cache; nothing is bundled and nothing needs an account ([real instruments](../assets/motion-sound/README.md#real-instruments)).
   When the music carries the reel, write the score yourself instead of planning it by rule: melody, arrangement and performance note by note, 103 recorded CC0 instruments ([your own sound](own-sound.md)).
3. **Synthesized instruments** when the recordings cannot be fetched (offline) or for a quick sketch: the same notes on the same grid; the mix says which parts were synthesized.
4. **A paid music generator** only when the user asks for it, with the cost stated first. It is harder to land on the frame; cut it to the grid with `music_edit.py` afterwards.
