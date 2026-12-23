# Project passport

`framecore-passport.json` in the project's folder keeps what the user has already decided, so nobody asks twice and a film made in several tools keeps one idea, one palette and one set of words. Format `framecore-passport/1`. [`passport.py`](passport.py) is Creative Studio's, copied here byte for byte (a test holds its hash): change it there first. Python's standard library only, no network.

```bash
python3 passport.py show                                   # here or up to four folders above
python3 passport.py init --title "Harbour lights" --language en
python3 passport.py set look.colors '{"ground": "#0b1420", "ink": "#f2ead8", "accent": "#e8a13a"}'
python3 passport.py add copy '{"id": "title", "text": "Harbour lights", "locked": true}'
python3 passport.py decide "Direction 2 with the ending of 3" --about idea --reason "It ends on people" --lock idea
python3 passport.py look                                   # "arg" for --look, "look" for the film plan
python3 passport.py compare plan.json page.html            # foreign colours, missing approved words
python3 passport.py check
```

What FrameMotion writes, when it knows it: `idea` (the sentence of what we see and what changes, and what was set aside), `look` (`colors`, `fonts`, `movement`, `light`, `texture.grain`, `repeats`, `never`), `sound`, `copy`, `subject` after the [research of a song](../../references/song-and-artist.md) (each line with its source) and `assets` with their licences. No prices, contacts, passwords or private notes about people.

- **The user's newest words win** over the file: update it, then work.
- **Only the user locks**, and a locked field changes only on their words: `--user-said "..."`, never invented. A detail of our own craft is noted with `--by framemotion`.
- `compare` reads text, not pixels: a tint may be right, and the finished frames are still looked at.
- Start one when the work goes on after the first answer (a direction is chosen, several pieces belong together, another plugin takes over), and say so in one line. Not for one quick piece or a question, and not when the user does not want the file.
