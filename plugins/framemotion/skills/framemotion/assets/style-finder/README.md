# Style finder

One sentence in, three directions out. The user describes the effect ("a tram in the rain at night, neon in the puddles"); FrameMotion offers three looks, each with a control frame, and renders the film only after the user picks one. The looks come from two places:

- **630 C++ 3D styles** of [petergpt/cpp-3d-styles](https://github.com/petergpt/cpp-3d-styles) (MIT, commit `839fc738a85513fc7bd14fb36076029e3d6ac89f`): six-second studies of light, material and camera, each rendered on the CPU by one C++ program, with no Blender, GPU or downloads of models. `cpp-styles.json` indexes them (titles, tags, facets, the one-line look, poster frame, SHA-256 of each still and film, film sizes) and lists the 13 Night Shift films. No code, still or film is in the plugin.
- **FrameMotion's own engines**, read live from [`engines.json`](../engines/engines.json), so the finder always offers the current set.

## Steps

Run from this folder (`python3 style_finder.py --help` lists every command).

1. **Find.** Translate the user's sentence into a few English words (material, light, place, movement, mood) and run `python3 style_finder.py find "wet neon street at night rain" --json`. It returns three proposals; when both sources fit, at least one is a C++ style and one an engine. Show them in the user's language: the look in one line, why it fits, and for a C++ style the subject of its study (the user's own subject replaces it later). Works offline.
2. **Control frame.** For each proposal the user wants to see, `python3 style_finder.py frame <style number or engine id> --out <dir>`: a C++ style gives its reference frame (about 40 KB from the pinned commit, kept only when its hash matches); an engine renders three frames (30, 60 and 90% of its film) side by side. Show the frames and wait for the user's pick. Reference stills need network access. Local engine frames need Node.js and the [engine workspace](../../references/first-setup.md#runtimes) set up with permission. If either route is unavailable, compare descriptions and say which pictures are missing.
3. **Watch instead of build (optional).** `clip <number>` downloads the style's finished six-second film (silent, 1024x576; size shown first, 0.4 to 27 MB, about 6 MB on average; the hash comes from the upstream recipe). `films` lists the 13 Night Shift films (27 to 201 MB each) and `film <id>` downloads one. Every download states its size and waits for `--yes`, which is given only after the user agrees.
4. **Render, on the user's computer only.** For a chosen C++ style:
   - `python3 style_finder.py doctor` checks a C++20 compiler, FFmpeg with libx264, ffprobe, git and Python. On a Mac the compiler and git come with the Xcode Command Line Tools (`xcode-select --install`), FFmpeg with `brew install ffmpeg`. Say what is missing before anything is installed.
   - `fetch --dir <library folder> --yes` (after the user agrees): a sparse git checkout of the pinned commit, only `skills/code-to-video-cpp` (about 55 MB of files, about 90 MB on disk with git, no films). Keep it outside the user's project and reuse it.
   - `extract <number> <scene folder> --dir <library folder>` writes that style's editable C++ build (upstream's own `styles.py extract`, run unchanged). Read its README.md: it names the entry point, the part to replace for a new subject and the check for the hardest moment.
   - Adapt the subject and timing to the brief, then `bash run.sh --preview <poster frame>` in the scene folder: a control frame of the adapted scene (about 15 s with the build on four Linux threads). Show it; only after approval run `bash run.sh` for the whole six-second silent film (about 150 s at 1024x576 on four Linux threads; 4K is about 16 times longer). On the user's Mac, start long renders through the render queue when it is available.
   - Sound, titles and the edit follow FrameMotion's usual layers (sound by Earshot or `sound.py`, frame QA every 0.5 s before delivery).
   For a chosen engine, plan the scenes and render as in [engine routing](../../references/engine-routing.md).

## Limits

- Compiling and full renders of C++ styles run on the user's own computer (a Mac or another machine with a C++20 compiler), never as a workaround in a cloud sandbox; a cloud session stops at the control frames and the plan.
- The 13 Night Shift films are to watch only: most of their shots need an Apple Silicon Mac (Metal, CoreText). Twelve Steps from the Sea has no published film file and is not listed. Parkour is left out (Apple keynote material, excluded from the MIT grant).
- The clip host is the author's own style viewer (`cpp-3d-styles.petergostev.chatgpt.site`); the hash in the index is the pin, so a changed file is refused. Stills and code come from the pinned GitHub commit.
- Each C++ film is a new program: adapting a style costs more time and tokens than an engine. Offer it where its look is the point (light, material, a photographed 3D world) and an engine where the job is text, a logo, an app or data.
- The upstream skill's step that sends a film to an outside model for review is not used; FrameMotion's own frame QA applies.
- Credit: keep upstream's MIT notice (`integrations/cpp-3d-styles/LICENSE`) with any copied code or film.

Measured 2026-12-13 in the Claude cloud sandbox (Linux x64, four threads): the index, `find`, `frame` for a style and an engine, `clip`, `fetch`, `extract` and `run.sh --preview` for style 616 (the frame matches the upstream still). `NOT_RUN`: a full `run.sh` of an adapted style, macOS (Apple Silicon and Intel), Windows, the Night Shift downloads.
