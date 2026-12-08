# Meme inserts

Read this when a video wants a meme-style reaction beat: a "wait what?!", a caption meme, a "3 hours later" card, sunglasses dropping onto a face, a confused look, the record-scratch freeze, or a famous reaction clip from a film, show or the internet.

There are two sources, and they are told apart on every job:

1. **Our own inserts, drawn in code** with the [meme inserts engine](../assets/engines/meme-inserts/README.md): nine reaction devices that are FrameCore Works' own drawing. No licence question, fine for clients and ads. This is the default.
2. **Famous reaction clips** (a scene from a film, a show, a viral video) from the user or from Vlipsy. Those belong to their owners, and nobody grants a licence for them. Creators use them all the time, and platforms often let them through or only claim the money, so this is the user's call. FrameMotion places them when asked and never presents them as licensed.

## Picking and timing an insert

- **One insert per joke beat.** It reacts to something just said or shown, so it lands on that word or that cut (within 2 frames of it), never before.
- **Short and held.** The core move takes 0.1 to 0.3 s, the words hold at least 1 s, the exit takes about 0.2 s. A whole insert lasts 1.5 to 3 s. More than one insert every 8 to 10 s tires the viewer.
- **Point at the subject.** Set `x` and `y` to the face, the eyes (pixel shades) or the thing pointed at, read from a frame of the footage at that moment.
- **Words in the safe area** (9:16: the top 14 % and the bottom 35 % stay free). The engine keeps them there, and the usual frame QA confirms it on the composite.
- **Sound makes it land.** Every insert lists its cues (impact, whoosh, riser, boom, pop, click, scratch); lay them on the frames and duck the music by about 6 dB under them ([engine README](../assets/engines/meme-inserts/README.md#sound)).
- **Over footage:** render with alpha, encode ProRes 4444 and hand it to FrameCut with its frame position ([engine contract](engine-contract.md#from-frames-to-a-framecut-motion-request)). Inside a FrameMotion film, composite it on its scene.

| The beat | Insert |
| --- | --- |
| A surprise, a twist, "say that again" | `slam-text`, or `focus-lines` with words |
| A before and after, a relatable truth | `impact-caption` |
| Time passes, a scene skip | `time-card` |
| Confidence, a win, a smug moment | `pixel-shades` |
| Dread, a bad sign, "oh no" | `doom-vignette` |
| "That's me", naming someone in the shot | `pointer-label` |
| Confusion | `question-marks` |
| Starting the story from a freeze ("you're probably wondering how I got here") | `record-scratch` (freeze the footage in the edit; the insert adds the flash, frame and label) |

## Famous reaction clips: Vlipsy and clips the user brings

[Vlipsy](https://vlipsy.com) is a library of short reaction clips with sound (films, shows, viral videos). It runs an official MCP server, `https://mcp.vlipsy.com/mcp`, with five read-only tools: search, tags, trending, all-time favourites and one clip by id. Vlipsy says in its terms that it does not own the clips and offers them under US fair use. The use is the user's responsibility, and Vlipsy forbids scraping its site or downloading its library in bulk. FrameMotion therefore never downloads from the Vlipsy website. It uses the MCP when the user has connected it, or a clip the user supplies.

**When the user is told about it** (one rule for Creative Studio, FrameMotion and FrameCut):

1. **Never at installation or in the welcome.** It is not part of setup.
2. **At the moment of need, once:** the user asks for a meme or reaction clip, or the plan has a reaction beat that a famous clip would suit, and no Vlipsy tool is in the session. Offer it in one short message, in the user's language:
   - what it is (a library of reaction clips with sound from films, shows and the internet);
   - what it takes: connect a connector and sign in with Google. A free account gives watermarked 480p clips, and Vlipsy Pro (paid, on their site) gives HD without the watermark;
   - how: in the Claude apps, Settings, then Connectors, then Add custom connector, named Vlipsy, URL `https://mcp.vlipsy.com/mcp`. In Claude Code, run `claude mcp add --transport http vlipsy https://mcp.vlipsy.com/mcp`, then `/mcp`, pick Vlipsy and sign in;
   - the alternative right now: our own insert from the table above.
3. **Declined or ignored:** never offer it again in this conversation (where the project keeps notes or a brief, record the answer there so later sessions do not ask). Build our own insert and carry on.
4. **Connected:** just use it. Search with the user's words, show three to five candidates (title, source, length, link), and let the user pick. Record each chosen clip in the asset list with its Vlipsy link, the original source it names, and `rights: third-party, not licensed (user's choice)`.
5. **Client work, ads and paid promotion:** before the clip goes into the edit, say once, in one sentence, that it is a clip without a licence and that platforms can mute, claim or block it. Offer our own insert instead. The user decides; do not repeat it after the answer.

A clip the user brings (from Vlipsy or anywhere else) follows rules 4 and 5: record it, warn once on client work, then use it.

**Placing a clip:** keep it short (cut it to the reaction, usually 1 to 3 s). Either cut to it full frame, or play it as a picture-in-picture box with a white border near the subject, inside the safe area. Keep its own sound, duck the music under it, and cut back on the next beat. A free Vlipsy clip carries a watermark and is 480p: say so, and do not hide the watermark.
