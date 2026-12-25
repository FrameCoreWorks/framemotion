# FrameMotion

Motion graphics from code for **Claude**, maintained by FrameCore Works. It also installs in Codex and ChatGPT, where it is not tested. FrameMotion turns an idea into a storyboard, builds the film in code (HyperFrames, canvas, GSAP or Remotion), renders the MP4, checks the file and reviews selected frames and cuts, with designed sound when wanted.

**Current plugin version: 0.53.8.** FrameMotion is a complete standalone plugin: it needs no other plugin, starts with its own short brief and takes a film from the idea to the delivered MP4. It also works as the motion companion of [FrameCore Works Creative Studio](https://github.com/FrameCoreWorks/framecore-works-creative-studio) when both are installed: then Studio keeps the brief, idea, copy locks, board approval and delivery, and FrameMotion does the motion plan, build, render and frame QA. Both talk through the shared `framecore-task-result/1` contract also used by Toolbox and Open Assets.

**Install:** paste this repository's link into your assistant and ask it to install FrameMotion; see [Installation](INSTALL.md) for each host.

## Watch it

[![A new café client writes to FrameCore Works on a phone, the creator asks about the mood and sends a finished motion reel that bursts out of its chat bubble](assets/demo/client-chat.gif)](assets/demo/client-chat.mp4)

From a chat to a finished reel: a client asks for a motion reel, the creator asks about the mood, and the reel plays out of its bubble.

| From a brief to a film | Vertical reel | Data and a name title |
|---|---|---|
| [![A written brief becomes four storyboard sketches, then the first one turns into the finished ad](assets/demo/brief-to-film.gif)](assets/demo/brief-to-film.mp4) | [![A sheet holding a brief is cut, folds itself into a printed box and unfolds into the FrameCore Works logo](assets/demo/paper-box.gif)](assets/demo/paper-box.mp4) | [![A bar chart grows and its tallest bar lies down and becomes the owner's name title](assets/demo/chart-to-title.gif)](assets/demo/chart-to-title.mp4) |
| A note becomes a storyboard, and the storyboard becomes the ad. | A brief on paper folds into a box and unfolds into the logo. | The tallest bar of a chart becomes the owner's name title. |

All of these were made with FrameMotion's motion route ([how they were made](assets/demo/README.md)).

## What it does

- **Finds the idea with you.** Drop in a song and it studies the artist, their videos and the genre before it proposes anything. With no idea at all, the idea room turns your own things into concepts and prepares them for review. A blind reading needs someone who has not seen the brief.
- **Draws in many hands.** Ready engines for type and logos, app and product films, charts, explainers, characters, paper and ink, 3D, pixel art and more; when none fits, it writes one for your film.
- **Mixes engines in one film.** One look, one timeline, and something that crosses every cut.
- **Makes the sound.** Music written in code to the times of the film, and effects on their frames.
- **Checks what it made.** Frames of the finished file, cuts, text sizes and safe areas, loudness.
- **Remembers decisions.** One small file in your project keeps the idea, colours and exact words for every FrameCore Works plugin.
- **Works as one agent, or as a team when you ask.** Team mode shows the crew and the cost first.

## Start here

- [Installation](INSTALL.md) for Claude Code, the Claude apps, Codex and ChatGPT
- [The skill](plugins/framemotion/skills/framemotion/SKILL.md) and its [motion workshop and decision table](plugins/framemotion/skills/framemotion/references/workshop/README.md)
- [Plugin changelog](plugins/framemotion/CHANGELOG.md)
- [Development rules](AGENTS.md) and the latest [handover](docs/handover-2026-12-23.md)

## What it needs

No account and no API key. Without code execution FrameMotion writes the storyboard and a motion contract you can watch and export in the [motion player](https://framecoreworks.github.io/framecore-works-creative-studio/). With Python 3.10+, Pillow and FFmpeg it renders through its Python renderer. Shell routes use FFmpeg and Chrome or Chromium. The engines package specifies Node.js 20 or newer. [Setup](plugins/framemotion/skills/framemotion/references/first-setup.md#runtimes) calls for Node.js 22 for HyperFrames. Pinned npm packages are installed only after you agree. Remotion is paid for companies above three people, and FrameMotion says so before choosing it.

## Licence

Apache-2.0. Bundled third-party engines, fonts and adapted material keep their own licences (MIT, Apache-2.0, OFL); see [NOTICE](plugins/framemotion/NOTICE) and, engine by engine with links to the original projects, [SOURCES](plugins/framemotion/SOURCES.md).
