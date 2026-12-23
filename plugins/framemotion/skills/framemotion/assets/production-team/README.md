# The production team

FrameMotion can work as one agent (the default) or as a small crew. The rule, the crew card and the cost stand in [SKILL.md](../../SKILL.md#rules-that-settle-the-common-doubts); this page is how the crew works. `team.py` is Creative Studio's file, copied byte for byte (a test holds its hash): change it there first. [`roles.json`](roles.json) is ours, contract `framecore-team/1`. Python's standard library only, no network; it starts nobody.

```bash
python3 team.py rooms                 # idea, music-film, reel, review
python3 team.py plan reel             # the crew card: waves, who hands in what, how many run
python3 team.py brief threed-artist --task "Shot 3 of 5, 4.0 to 7.5 s: ..." --out shots/03/NOTES.md --passport framecore-passport.json
```

## When it helps

Several ideas made without seeing each other; separate shots of one reel in different engines; reviewers who did not make the film. It does not help with one short timeline, one logo, or a chain where each step waits for the last: there one agent keeps the thread better. Say so, then respect the user's choice.

## An idea room that beats one agent

Many short ideas and one chooser, not a few polished ones and a vote. In Creative Studio's blind comparison on four briefs (2026-12-23, judged by models, not people) a crew whose helpers each brought one or two finished directions lost to one agent, 31 to 113; with the order in the room's note (`team.py plan idea`) it won 52 to 12, for about 4.6 times the usage. The fit to the brief did not improve, so check that yourself.

## One reel, several makers

1. **Settle first, alone:** the brief, the idea, the scene plan with firm times, the look, the exact words. They go into the [project passport](../project-passport/README.md): helpers know only what is written.
2. **One folder per shot**, `shots/NN/`, one helper in each. The brief names the shot's seconds, its size and frame rate, what is on screen at its **first and last frame** (the thing that crosses the cut, its place and colour), and the engine or the reason to choose one. The music's times are fixed before the shots start.
3. **A helper hands in** the source, three check frames (first, middle, last) and a small preview, never only a text that says it is done. Open them.
4. **Two rounds at most per shot.** After the second, rebuild the shot yourself or drop it from the plan.
5. **The finisher joins** the shots with [`compose.mjs`](../../references/mixing-engines.md): one look, the cuts on a sheet, one master. Nobody else touches the timeline.
6. **Fresh eyes last:** the cold viewer gets the film without author or explanation, the quality reviewer gets the brief.
7. **Report** in a few lines: what each hand made, what was thrown away, how many helpers ran, the tokens when the host shows them, and what nobody checked.

Renders are heavy: two or three shots at once on an ordinary computer, the rest wait. When two helpers need the same library (`npm ci` in the engines folder), install it once before they start.

A helper never gets more rights than you have: no paid generation, uploads, messages or publishing without the user's yes for that step.
