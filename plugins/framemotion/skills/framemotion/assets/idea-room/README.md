# Idea room

`ideas.py` deals combinations of real things from a brief and runs a blind test on ideas. Offline, Python 3.10 or newer, no packages. The method: [the idea room](../../references/idea-room.md).

| Command | Gives |
| --- | --- |
| `deal --part A --part B --part C ... --cards 10 [--seed N]` | Two parts per card, one of 14 operations, one ready engine and one rule. The first five cards cover up to ten parts. Every pair comes once before one repeats. A seed replays the same ordered inputs on the same version. Save the cards with `--out cards.md` to keep them across updates. |
| `blind ideas.json --out DIR` | `packet-a.md` and `packet-b.md` (different orders, no names, no reasons) and `key.json`. Refuses an idea whose name stands in its text |
| `tally DIR answers.json` | votes, "seen before", "lost" and retellings per idea, with suggestions kept separately; says when a place in the list was chosen, or when the obvious idea is remembered as well as the rest |
