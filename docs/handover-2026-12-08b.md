# Handover 2026-12-08 (b): meme inserts, FrameMotion 0.18.0

Owner request 2026-12-08: creators drop meme reaction clips into their edits and FrameMotion had none. The owner asked to review Vlipsy (vlipsy.com) and then chose on a decision card: "Vlipsy przez MCP + własne wstawki" (use Vlipsy through its official MCP when the user connects it, plus our own inserts drawn in code).

## Vlipsy facts (checked 2026-12-08 at the source, no sign-in)

- Terms (updated 2025-05-08), section 6: Vlipsy aggregates clips already public on the internet and offers them under US fair use; it owns none of them; use outside the service is the user's responsibility; no scraping, no bulk download, no API without permission.
- Section 8: the old API is halted. Pricing: free (watermark, 480p, ads) and Pro (about USD 3.50 a month billed yearly; HD, no watermark, .m4a audio). Pro gives no rights to the clips.
- Official MCP `https://mcp.vlipsy.com/mcp`: five read-only tools, Google sign-in for every tier, free tier returns watermarked 480p previews.
- Open Assets cannot carry it as a provider: no open licence, account required, scraping forbidden.

## Done

- `assets/engines/meme-inserts/` (own engine, nine inserts, README with cues), registered in `engines.json`.
- `references/meme-inserts.md`: insert per beat, timing, sound, and the Vlipsy offer rule (at the moment of need, once; never at installation; declined = not repeated; one licence sentence for client/ad work).
- `SKILL.md` line on short looks now routes a meme or reaction beat (budget 52,000 bytes, exactly at it).
- Tests: `tests/meme-inserts.test.mjs`.

## Next (same owner decision)

- FrameCut: place a reaction clip or a meme insert on the timeline, the same offer rule.
- Creative Studio: route "meme insert / reaction clip" to FrameMotion and FrameCut, pin FrameMotion 0.18.0.

## Evidence

`python3 tools/check.py`, the engine tests and a contact-sheet review of the nine inserts in the Claude cloud sandbox. Fresh-client behaviour `NOT_RUN`. Codex and ChatGPT Work `NOT_TESTED (by policy)`.
