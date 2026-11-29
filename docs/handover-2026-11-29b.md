# Handover 2026-11-29b: audit fixes (FrameMotion 0.10.1)

Owner request 2026-11-29: fix the FrameMotion findings of two independent read-only audits of the five FrameCore Works repositories, one by Claude Fable 5.2 (ids `F-0NN`) and one by Gemini (ids `Gemini F-NN`). Both audits read 0.9.2; this release starts from 0.10.0 (`1f2632f`). Every finding was checked at its source before a change; audits can be wrong.

## Fixed

| Finding | Checked at the source | Change |
| --- | --- | --- |
| F-012 glyph check off without fontTools | Reproduced: `motion_acceptance_test` failed in the sandbox without fontTools (the renderer drew a CJK letter as a box) | Pillow fallback: each character's outline against the font's `.notdef` glyph; `glyph_check` in the summary; new test |
| Gemini F-02 CVRL tables in Reanimate | True: `core/colorspace-data.mjs` held three cvrl.org tables that state no licence; rule 6 is a closed list | File removed; `core/colorspace.mjs` computes the tables (Wyman, Sloan and Shirley 2013 fit of CIE 1931, chromaticity, Hunt-Pointer-Estevez cones). Up to 0.40 different from Reanimate's numbers; no ported example uses them. NOTICE, sources.json, manifest, README, test |
| F-031 photoreal determinism | Reproduced here with Playwright's Chromium (same hashes as the audit's Chrome 158): Hairline spice rack frame 0 after frame 120 differs in 285 pixels (at most 26/255), visually identical | Runner hides the captured element for one painted frame before each screenshot (visibility, so CSS animations keep their place). The 2026-11-18 branch `fix/render-repaint-determinism` tried `display: none` on `body` and reverted it; that branch is now superseded |
| Gemini F-05 dangling symlink | True: `fs.existsSync` is false for a dangling symlink, so its path was returned | `lstat` then `realpath`; a dangling symlink is refused; test no longer needs `/etc/hostname` |
| F-022 / Gemini F-07 no result emitter | True for the `framemotion` capability (only Earshot had one) | `assets/motion-render/task_result.py` and `tests/task_result_test.py`; `capabilities.json` `envelope` |
| F-001 two install routes | True: INSTALL.md called `framemotion` the only marketplace | INSTALL.md and plugin README: with Studio use `framecore-works`, alone use `framemotion`, never both |
| Gemini F-09 captions.py dead path | True: path to Studio's removed `hyperframes-workflow` | Refreshed from FrameCut `67b2e6c0` with one recorded change; AGENTS.md rule 10 names FrameCut |
| F-023 / Gemini F-09 Earshot fork | Partly wrong: the copy was already hash-recorded (`integrations/earshot/source-manifest.json`, `tests/earshot_copy_test.py`); the four scripts differ from Toolbox in names and paths only, and all 28 Toolbox source files are unchanged in 1.18.2 (`9782af24`) | Recheck recorded in the manifest (`rechecked`); routing reference no longer names 1.15.1 |
| F-013 / Gemini F-14 stale front page | Partly fixed by 0.10.0 already (version); handover link and root CHANGELOG still stale | Current; `tools/check.py` now requires the README version, the newest handover link and changelog entries |
| F-011 / Gemini F-11 size | True: 4,539 package files now, limit 5,000 | `tools/check.py` fails at 5,000 and warns above 4,750; `SKILL.md` budget 52,000 bytes (51,534 now) |
| Gemini F-06 @fontsource test | True: no skip guard | Skips with an `engines:` reason, so CI (`FRAMEMOTION_REQUIRE_RENDER=1`) still fails if it is skipped |
| F-030 / Gemini F-18 install scripts | True | `--ignore-scripts` on the Animate engine's `npm ci` (Playwright 1.56 has no install script; browsers are a separate step) |
| F-020 missing tag v0.4.3 | True | Recorded as history in the plugin CHANGELOG (tags come from the release workflow only) |

## Declined or left for the owner

- **Removing the 220 duplicate files (11.4 MB) or pruning the library** (F-011, Gemini F-11; owner 2026-11-29: postponed): the duplicates sit inside hash-recorded 1:1 upstream copies and self-contained style folders (fonts in each Lemo style's demo, the launch films' shared scripts). Sharing them changes upstream bytes and engine paths and needs every affected film re-rendered and checked; it is a bounded task of its own. The new file-limit check stops growth before the limit.
- **`execSync('npm root -g')` in Animate tools** (Gemini F-18): a fixed command with no user input, used only as the global-Playwright fallback; not a security issue, kept.
- **ISC material** (d3-scale-chromatic's turbo, cividis and sinebow formulas, carried by public-domain Reanimate; world-atlas, an npm package never bundled): the owner admitted ISC (MIT-equivalent) on 2026-11-29; AGENTS.md rule 6 and the sources test name it since 0.10.2.
- **OFL fonts, CC0 audio, Unlicense, Natural Earth, GSAP, Remotion** (Gemini F-02 licence score): OFL, CC0, Unlicense and Natural Earth are on rule 6's list; GSAP and Remotion are npm packages installed after consent and never bundled. No change.
- **p5-brush skipped on CI** (Gemini F-06): owner-approved `KNOWN-CI-ONLY` since 2026-11-18, in the backlog.
- **Remote branches** (F-021): 11 branches are not ancestors of `main`; branch deletion is the owner's (rule 1). Turning on "Automatically delete head branches" would stop new ones.
- **Studio-side findings** (Studio's companion registry versions, its `framemotion/earshot` registry entry, Gemini F-03 and F-10): Creative Studio's thread.

## Checks

- `python3 tools/check.py` (full) in the Claude cloud sandbox with the engines (`npm ci --ignore-scripts`) and Playwright's Chromium; see the pull request for the result and CI.
- Frame QA of the Hairline example: frame 0 drawn alone and after frame 120 has the same hash (`48f3f24e67fcb597`) with the new runner.
- Codex and ChatGPT Work: `NOT_TESTED (by policy)`. Behaviour in the Claude apps: `NOT_RUN`.
