# Not the same film again, and a brand that moves like itself

Open this for the second film for the same person, for several films in one job, and for any film for a named brand.

It comes from a real batch (December 2026): ten pitch films for ten well-known brands, each with its own story, palette and logo. The owner's verdict: "each has some idea, but the execution is not perfect; four of six look like the same style". Two causes, both before the animation. One brief had been used for all ten: a person at once, large faces and hands, a clean background, a small trouble that the product solves. And the study of each brand had measured how its own films cut and move, but the storyboards took over only the colours, the props and the end card.

## 1. Put the new film above the earlier ones

Do it on the key frames, before anything is animated, and once more on the preview:

```bash
python3 assets/motion-quality/film_gate.py siblings NEW_FRAMES_OR_FILM OLDER.mp4 OLDER_FRAMES/ --out siblings.png
```

One row per film, in grey, because colour hides sameness. Take the last three to five films of this person or this job (their folders, the [reel log](reel-workflow.md#reel-log), the "used" notes of the [taste card](../assets/taste/README.md)). None within reach: say so and compare with what you would draw by habit. Ask about each earlier film:

| | The same when |
| --- | --- |
| Who is in it | the same figure (large head, round glasses, blush, jumper) or the same kind of hero |
| How it is framed | the same shot size, number of figures and place on the frame, shot after shot |
| How it is built | the same order: small trouble, gesture, product, smile, logo on a flat ground |

**Two of three the same: change the direction, not the palette.** A series the user asked for is the exception: then sameness is the task, and the passport's `look.repeats` says what stays.

What to change first:
- **The hero.** A person is one choice of many: the product, a letter, a shape, a crowd, a place, a machine, the user's own footage. Several films in one job: at most half with drawn characters, unless the user asked for them.
- **The medium** (`menu.py pick` for this scene, not the engine of the last film).
- **The build:** one take without a cut, a loop, a list that speeds up, a process shown backwards, a single object that changes.
- **The brief itself.** Rules copied from the last job make the last film. Keep what this brief needs and drop the rest.

## 2. The brand in the movement, not only in the colours

Colours, props and the end card are the easy third. Before the concept, look at two or three of the brand's own recent films (the user's files or links first, then its public channels) and write down what you measured, with the source and the time:

| Look at | Write down |
| --- | --- |
| Cutting | length of the shots, where the pace changes, what the cut sits on (a step, a word, a hit) |
| Camera | standing, following, circling; height and distance; what it never does |
| Movement | what moves first, how it starts and lands, springy or exact, how much stands still |
| Type | how words come in and go, size against the picture, how long they stand |
| Sound | what carries it: a voice, a beat, real noises, silence |
| Ending | how the logo arrives, how long it stands, what comes before it |

- **Carry it over.** Put three to five of these into the passport (`passport.py set look.movement "..."`), and into the shot table a line per shot: which trait of the brand this shot moves by. A study that stops at the storyboard is lost work.
- **The test.** Show the key frames and the plan in grey, without logo and name. Whose film is it? If only colour or logo could answer, go back to this table. Then put a competitor's name on it: a film that still works was not made for this brand.
- **Not one frame copied.** Take the manner, not a shot, a slogan or a character ([limits](brand-inspired-requests.md#hard-limits-only-these)). No film within reach: say so, and derive the movement from the brand's product and words, marked as your proposal.

## 3. Every quiet stretch has a reason

`motion_activity.py` lists stretches of 1.5 s and longer in which almost nothing changes (a hand moves, the rest stands). For each one say in a few words what the viewer reads, waits for or feels. "The mother decides" is a reason; "the illustration is pretty" is not. Without a reason, shorten it, or give the shot a second plane, a camera move or a change of light.

It is a question and not a limit. Measured on 21 films on 2026-12-25, a film the owner loved was as quiet as the ones that were called imperfect (31 % of the time against 17 to 33 %), so a lower number alone does not make a better film.
