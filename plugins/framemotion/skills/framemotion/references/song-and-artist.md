# The song and the artist: research before any concept

For every film to music by a real artist: a song or a music video is dropped in, a link is pasted, an artist is named, a lyric video, a teaser, a cover loop or a stage visual is asked for. **Start the research yourself, before the first idea and without being asked.** Say it in one line ("This is X by Y. I'll look at the videos, covers and socials first, then come back with concepts") and go. A concept made without it fits any song, and that is how it will look.

Skip it only when the user says so, when the music is a bed bought or made for the film, or when the research for this artist is already in the project (then update it).

## 1. Who and what

```bash
python3 assets/artist-research/artist.py identify song.mp3 --out research
```

Reads the tags, the cover and the file name, offline. Then settle it with what you have: words on screen in a video, the lyrics in the file, the title in the link. When tags and evidence agree, go on. When you only have a guess, ask one line: "Is this *Title* by *Artist*?" and use the wait to measure the song. Never name an artist from the sound of a voice.

- **Unreleased song:** ask nothing about it in public places. Search the artist only; do not put the title or the lyrics into a search or a catalogue.
- The file itself is never uploaded to a recognition service without the user's yes.

## 2. The research

About ten to twenty look-ups, in this order. Stop when new pages repeat what you know.

```bash
python3 assets/artist-research/artist.py lookup "Artist" "Title" --country PL --out research
python3 assets/artist-research/artist.py watch https://youtu.be/... https://youtu.be/... --out research
```

`lookup` gives genres, releases with dates, official links and socials, the newest music videos with stills and cutting pace, and the covers, as two sheets of pictures. **Open the sheets and look at them**; the numbers are only a help. `watch` does the same for YouTube links (public stills only) and for files the user gave. A shell without a network, or a host without a shell: do the same by searching the web and opening the pages.

| Look for | Where | What you need from it |
| --- | --- | --- |
| **The artist** | own site, an interview or two from the last two years, a review of the newest record | how they describe themselves, what they joke about, what they are tired of, how the voice of their texts sounds |
| **Their videos** | the video sheet, the channel, "directed by" credits | world (home, street, stage, studio, drawn), do they appear and how, light and colour, camera, pace, humour or pathos, what comes back in every film |
| **The current era** | covers, single art, posters, tour visuals of the newest release | its colours, letters, signs. A new song belongs to this era, not to the debut |
| **Their socials** | links from `lookup`, searched posts, the user's screenshots when a page is closed | what the audience answers to, own photos or designed graphics, running jokes, formats they already use |
| **How people took it** | reviews and comments under the last two or three videos, news about them | what fans loved, and what they turned against (a look, a tool, a brand deal). One such fact can rule out a whole concept |
| **The genre here and now** | five recent videos of close artists in the same scene and country, a piece about the scene | what everyone does (so you can name the cliché), what the listeners expect to be there, what nobody does |
| **This song** | the lyrics, what the artist said about it, the song measured | who speaks to whom, what changes from the first verse to the end, the one line people will quote, the sound that carries it |

Measure the song: `python3 assets/motion-sync/music_map.py song.mp3 --json research/map.json` (tempo, bars, sections, lifts and drops). Compare it with the public preview: another tempo or no voice means that the file is not this song (a wrong export, a stem, a test); say so first. Whisper or the user gives the words; check them against the printed lyrics.

**Connected tools** (a YouTube, Instagram or video-search connector in the user's own account) may be used when they are there. A step that costs credits needs the user's yes first.

**When the pages say little:** a new or tiny artist has no past to study. Say so, do not fill the gap with invention, take the song, the scene and the user's photos as the source, and ask two questions: *which three videos would you love to have made?* and *what must never appear?*

**Namesakes.** `lookup` marks when it is not sure who it is. Check one hard fact (this song, this country, this label) before you believe a page.

## 3. The artist sheet

Write it to `research/artist-sheet.md` and show the user the short version, at most twelve lines. Every line is a fact with its source, or is marked as your reading.

```text
WHO        name, where from, genre in their own words, how long, size of the audience if known
VOICE      three words, and one short thing they said (source, date)
ERA        the newest release: colours, letters, signs (source)
VIDEOS     5 to 8 looked at: title, year, one line each: world, artist in it or not, light, pace
CONSTANTS  what comes back in most of them
NEVER YET  what they have not done, that would still be them
SCENE      what the genre does all the time; what the listeners would miss if it were gone
SONG       what it is about, what changes in it, the line, tempo, the moment (seconds)
AUDIENCE   where they watch, what they answer to
AVOID      clichés of the genre, looks that belong to another artist, what the artist disliked
UNSURE     what could not be found or checked
```

## 4. From the sheet to a concept

Decide first how the picture stands to the words: it **shows** them, **adds** what they leave out, or **contradicts** them. Showing them word for word is the weakest and the most common; take it only for a joke or a lyric film.

Then three concepts at three distances from the artist's own world, so the user can choose how far to go:

1. **Their world, one step on.** The constants stay, and one thing happens that never has. The safest for fans.
2. **Their world, another medium.** The same signs and colours, carried by a mechanism they have never used: an engine that turns their recurring object into the film.
3. **From the song alone.** The picture comes out of one sound, one line or the change in the song. The farthest; it must still be possible to say why it is theirs.

For each: one sentence of what happens, **the evidence** (which line of the sheet it stands on), what the drop or chorus does on screen, which engines draw it (`menu.py cast` when there is more than one), what is a cliché here and how it is avoided, and one risk. Recommend one.

**Two tests before showing them.** *Swap:* put another artist of the genre and another song in; when the concept still works, it is not about this one: go back to the sheet. *Fan and stranger:* would a fan say "of course", and would someone who has never heard of them still watch? Aim for both; name it when a concept has only one.

Stuck, or three concepts that look alike: deal cards from the sheet's lines and the song's sounds in [the idea room](idea-room.md#3-combine).

Genre is a starting point, not a rule. Do not dress every trap track in chrome and every folk song in linen; the listener has seen that. Take from the genre what people need to feel at home (usually pace, density and attitude) and choose the picture from the song.

## 5. What it looks like in motion

| From the research | Becomes in the film |
| --- | --- |
| cutting pace of their videos, the song's bars | shot length; slower than their usual pace is a decision to name |
| the era's colours and letters | `look` (ground, ink, accent) and the typeface; a free typeface of the same character, never a lookalike of a custom logo |
| a recurring object or place | the main subject, or the thing that crosses every cut |
| the lift, the drop, the empty bar | the one big change on screen; hold still in the bar before it |
| the voice: joking, tender, angry | easing, density, how long a word stays |
| the audience's habits | format, where the first second starts, whether it loops |

## Limits

- Pictures in `research/` are for study. None goes into the film, and none is traced. Take a mechanism, a colour relation, a pace; never a director's shot list, a character or a logo.
- No likeness of the artist, no imitation of their voice, unless it is the artist's own project or the user has the right and says so.
- Lyrics on screen need the right to use them. Quote a line when talking about them; do not paste the whole text into the project unless the user supplied it.
- Private life, health, family and gossip stay out of the sheet, also when the press writes about them.
- Do not present a guess as knowledge: "their videos are mostly nocturnal (6 of 8 looked at)" is a fact, "they are a lonely person" is not.
