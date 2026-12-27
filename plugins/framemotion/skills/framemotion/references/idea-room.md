# The idea room

How to find an idea when there is none, how to combine what is there, how to step aside and look again, and how to test an idea on someone who does not know what you meant. For FrameMotion's [stage 1](reel-workflow.md#stage-1-idea-and-look-one-package), the three directions of a [discovery talk](discovery.md) and the concepts after [the research of a song](song-and-artist.md). When Creative Studio leads, its idea method gives the directions; use its decision without opening a second idea round.

**Skip it** for an exact brief, an approved concept or a correction. The user's own idea is built, with at most one other view of it as an offer.

**You may lead.** When the brief leaves the idea open ("a Christmas card for my parents-in-law"), do not hand the questions back. Invent the whole film: its story, its hand, its music from something these people know, and a detail nobody asked for. Say in one line what you decided, and make it. Offer a choice when a choice helps, not to avoid making one.

## 1. Clear the obvious

Write ten short titles of films for this brief, fast, in one go. These are the ones everybody would make. Name the most obvious motif in one line and set it aside. Then write to yourself: *revise them to be bolder and more different from one another*, and look at what appears from the eleventh on. Asking once for "three creative ideas" gives three neighbours; asking for a batch and then for distance does not.

## 2. Collect parts

Six to ten **real things** from the brief, small and exact: an object, a gesture, a place at an hour, a sound, a number, a sentence somebody says, the name's letters, what goes wrong on a bad day. "Quality" and "passion" are not parts; "the bell over the door" is. Two or three may come from far away: the user's hobby, the street outside, the month. Missing parts are asked for in one line: "Tell me three things you see on the way to work there."

## 3. Combine

For someone who finds it hard to invent and easy to combine, this is the way in. Deal cards from **their** parts and let them react:

```bash
python3 assets/idea-room/ideas.py deal --spread --part "the bell over the door" --part "the first tram at 4:50" \
  --part "a paper bag with a grease stain" --part "starter from 1987" --cards 10
```

Each card puts two parts under one operation, one drawing hand (an engine) and one rule. Most are nonsense; that is their job. Take the three that made you **see a picture**, finish them into a sentence with a change in it ("X happens, so Y is different, because Z"), and bin the rest. Swap hand and rule freely. Show the user about six finished ones as short lines and ask: "Which two would you put together?" Their mixture is usually better than any card. For a short list, `--spread` uses every part by card five for ten parts, or card four for seven. Keep the printed options privately. Replay with `--seed N --spread`, or just `--seed N` for the original order.

Without a shell: write the parts in two columns, draw a line at random, and put between them one verb: *becomes, hides, replaces, obeys, follows, is made of, is missing from, does the work of*.

## 4. Turn the best one round

Hold the strongest idea still and look at it from places where you do not usually stand. Two or three that hurt, not all:

| Stand | Ask |
| --- | --- |
| at the end | What if the last frame is the first? |
| on the other side | Who loses something here? Tell it from there. |
| very near, very far | What does it look like to an ant, from a satellite, in a hundred years? |
| in the other sense | With the picture off, what do I hear? With the sound off, what is left? |
| without the best part | Take away what I like most. Is there still a film? |
| the opposite | What would prove the opposite? Is that funnier or truer? |
| an ordinary person | A tired nurse on a tram, a boy of ten, the competitor's driver: what do they say after three seconds? |

Borrow **ordinary people**, not famous directors: "think like a great creative" pulls every idea to the same place.

## 5. Step aside

Three moments: **after the idea is chosen, after the key frames, after the preview.** Stop building for a minute. Put away what you have made, take only the brief (who, what they should remember, what must be on screen) and answer: *if I started today, knowing only this, what would I make?* Write one paragraph before looking back. On open work, use the existing two-state test once for the lead idea. Privately predict one misreading. Which transformation rules it out? If neither state shows it, let a real constraint change what moves or what stays still. Preserve intended ambiguity.

Then compare the two with the names taken off:

- **The new one is better:** say so, also when much is already built. State what the change costs and let the user decide. After the key frames or later, offer it, do not switch silently.
- **The old one is better:** go on, now with a reason in one line.
- **Each has something:** take the one element that the new one does better.

Also ask whether the problem is the right one. A fourth correction of the same scene usually means that the scene is not needed: *what if we solve it without this shot?*

## 6. Test the idea blind

Finished frames get a stranger's eye; an idea deserves one before it costs a week. Write each idea as **what a viewer sees**, about 40 to 70 words, equal in length, without its name, your reason, the engine or "I recommend". Put the obvious one from step 1 among them, marked `"obvious": true`: it is the bar to clear.

```bash
python3 assets/idea-room/ideas.py blind ideas.json --out blind     # [{"id": "...", "name": "...", "happens": "...", "obvious": true}]
python3 assets/idea-room/ideas.py tally blind answers.json          # the readers' answers put back on the ideas
```

Before the packets go out, do the **swap test** yourself: put a competitor's name and logo (for a song, another artist) in place of this one. If the film still works, the idea belongs to nobody. Go back to the parts and let something only this client has cause the event.

Default to a labelled self-check. Never tally it. When unbriefed people are available locally, or isolated readers are already assigned after explicit team choice and crew cost approval, give each a single packet alone. Inspect the text for hints. Keep the key, brief, project, other answers and filenames private. Every idea changes position and letter. Retell each one before suggesting changes. One answer per packet, with its ticket. A null choice or repeated card leaves preference open.

| Answer | What it decides |
| --- | --- |
| *Retell* | They tell another story than yours: the idea is not on screen yet, it is in your explanation |
| *Stands out now* | Compare the event with the retelling before trusting agreement |
| *Seen before, fits anyone* | Back to the parts: something only this client has must cause the event |
| *Lost* | One thing too many; take out the one you are proudest of |

The test finds weak ideas. It does not choose the best: a model as a reader prefers what is smooth and familiar, so an idea remembered by one and misread by another can be the one worth saving. You recommend and the user decides. One reader gives one opinion.

## 7. What the user sees

Not the workshop. Three ideas that differ in **what happens**, one sentence each, one picture each, one risk each, your recommendation, and one line about what was set aside. When the test changed something, say what ("two readers thought the bell was an alarm, so now we see the door").

Keep `ideas/` in the project: the binned cards are the first place to look for the next film.

## Where this comes from

- Ten short titles, then "bolder and more different"; ordinary people instead of famous creatives: [arXiv 2602.20408](https://arxiv.org/abs/2602.20408).
- Structures that return in award-winning advertising: Goldenberg, Mazursky and Solomon, *The Fundamental Templates of Quality Ads*, Marketing Science 18 (1999).
- Readers favour a position ([arXiv 2406.07791](https://arxiv.org/abs/2406.07791)) and models their own writing ([arXiv 2604.22891](https://arxiv.org/abs/2604.22891)): two orders, no names, people first.
- More variety can cost quality ([arXiv 2611.34760](https://arxiv.org/abs/2611.34760)): widen first, then choose hard.
