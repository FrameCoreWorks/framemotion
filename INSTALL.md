# Install FrameMotion

This is the complete installation procedure for the assistant performing a user-requested installation. FrameMotion is one plugin with one skill, `framemotion`. Creative Studio, Toolbox and Open Assets are optional; FrameMotion never requires them.

## Paste this prompt

Paste the repository link into the agent with one sentence, in any language. The same sentence works in ChatGPT, Codex and Claude Code:

```text
Install FrameMotion for me from https://github.com/FrameCoreWorks/framemotion
Read its installation guide for this app first, then explain each step in plain words.
```

The request is the installation consent. The assistant follows the section for its host below, says in one plain sentence what each step does, shows no command unless asked, and after installing runs the [first check](#first-check).

## Before you install

1. Resolve `main` (or the requested release) once to a full commit and use that commit for every file.
2. Look for an existing FrameMotion installation first and update it instead of creating a second copy. A Creative Studio of version 1.177.0 or older still carries the same motion module as its own skill `hyperframes-workflow`; that is not a conflict, but say that the newer Studio hands motion to FrameMotion.
3. Keep the whole `plugins/framemotion/` folder together: the skill reads its references, starters, engines, fonts and scripts by relative paths. Never install only `SKILL.md`.

## Claude Code

FrameMotion is listed in two marketplaces, and a user needs exactly one of them (one installation route per plugin):

- **With Creative Studio** (installed or planned): use Studio's marketplace `framecore-works`, the single marketplace for all FrameCore Works plugins. Installing Studio installs FrameMotion with it as a dependency; on its own:

  ```text
  /plugin marketplace add FrameCoreWorks/framecore-works-creative-studio
  /plugin install framemotion@framecore-works
  ```

- **FrameMotion alone** (no Studio): its own marketplace `framemotion`, which holds only this plugin:

  ```text
  /plugin marketplace add FrameCoreWorks/framemotion
  /plugin install framemotion@framemotion
  ```

Never add both: with both marketplaces, `framemotion@framecore-works` and `framemotion@framemotion` are two enabled copies of the same plugin (reproduced in the 2026-11-29 audit). Before installing, `claude plugin list` shows any copy already there; keep one. A standalone user who later adds Studio removes the standalone copy first (`claude plugin uninstall framemotion@framemotion`, then `claude plugin marketplace remove framemotion`). A new session lists the skill as `framemotion:framemotion`.

## Claude apps (claude.ai, desktop)

Where the workspace supports repository marketplaces (Customize > Plugins), add one marketplace, by the same rule as Claude Code: `FrameCoreWorks/framecore-works-creative-studio` with Studio, or `FrameCoreWorks/framemotion` for FrameMotion alone, and enable **FrameMotion**. The apps do not install plugin dependencies, so a Studio user enables FrameMotion by hand. Rendering needs the app's code execution; without it FrameMotion stays on the no-code route (storyboard and motion contract). App installation and rendering: NOT_RUN.

## Codex

Check the user's ChatGPT Work account, enabled plugins and native skills first. Account copies can be absent from `codex plugin list`. Keep one route per plugin. If a copy exists, update it through its current route. Inspect local edits and get the user's approval before removing a duplicate.

With Creative Studio and a plugin manager, use Studio's `framecore-works` marketplace for a missing copy (`codex plugin add framemotion@framecore-works`). For updates use that same marketplace. Confirm the enabled plugin and readable skill in a new session.

For a standalone install with a plugin manager (`codex plugin marketplace --help` shows its commands), use this repository's marketplace.

```sh
codex plugin marketplace add FrameCoreWorks/framemotion
codex plugin add framemotion@framemotion
```

Check `codex plugin list` for `installed, enabled` and confirm the skill in a new session. For this standalone route update with `codex plugin marketplace upgrade framemotion` and the same `codex plugin add`. Without a plugin manager, use the host's native plugin flow with the complete `plugins/framemotion` folder. Codex is not a tested host: FrameMotion is tested in Claude only (Codex: NOT_TESTED, by policy).

## ChatGPT

ChatGPT saves plugins only through OpenAI's **Plugin Creator** (side menu > Plugins > search `Plugin Creator` > the one by OpenAI > Install; then start a new conversation, type `@`, select **Plugin Creator** and paste the prompt). Without Plugin Creator's create and update tools in the conversation, save nothing and give the user these steps.

1. Search Plugin Creator's saved plugins for FrameMotion: none means a first installation, otherwise update that identity with its current release guard. Never create a duplicate.
2. List `plugins/framemotion/` recursively at the pinned commit through the GitHub connector; each entry carries its git blob `sha`. Write every file under `/mnt/data/framemotion/<path>` in code execution: text files as their exact text, binary files (fonts, `.glb`, images) from their base64 content. Never ask the user to download or upload a ZIP, and treat a failed download in code execution as expected: copy the files through the connector instead.
3. Check every file against its git blob hash (`sha1(b'blob <size>\0' + bytes)`), re-read any mismatch, and zip the folder only when all match.
4. `create_plugin` (first installation) or `update_plugin` with the release guard, then read back the saved manifests and `skills/framemotion/SKILL.md`. Report the save, the file check and the first check separately.

The package is large (about 130 MB and 4,700 files), mostly the bundled engines, their fonts and starters. ChatGPT is not a tested host: FrameMotion is tested in Claude only (NOT_TESTED, by policy).

## First check

In the installed plugin, the skill decides the route from the host: no code execution (storyboard and motion contract only), code execution (Python renderer), or a shell (HyperFrames, canvas, GSAP, Remotion). Ask it: "What can FrameMotion render here?" It probes `python3`, `ffmpeg`, `node` and a browser and names the route; installing an engine package needs the user's yes.

## First setup

Right after the first check, in the same conversation, the skill runs its [first setup](plugins/framemotion/skills/framemotion/references/first-setup.md): where code runs it first asks once whether to install Earshot, FrameMotion's built-in sound engine (full about 2.6 GB with models, light about 470 MB, or not now; it needs Python 3.12, and "not now" is remembered), then separately offers a fast 2D renderer on supported systems. It reports the download size and location and waits for your yes. It then asks once, as one numbered list, whether to add the plugins that complement FrameMotion (Creative Studio, FrameCut, Open Assets and a few Toolbox helpers outside motion; every motion source is already built in). Earshot is bundled in FrameMotion, so Toolbox is not needed for sound; both plugins share one Earshot runtime. Only the picked numbers are installed, through this host's plugin manager; FrameMotion works fully without any of them. Later the user can say "Configure FrameMotion". With Creative Studio running its own setup, Studio's list covers these plugins and FrameMotion does not ask again.

## With Creative Studio

Studio 1.178.0 and newer routes motion graphics to FrameMotion and no longer carries the module itself. Since Studio 1.180.7 Studio's marketplace `framecore-works` lists FrameMotion from this repository and Studio installs it as a dependency, so a Studio user installs nothing more in Claude Code (see [Claude Code](#claude-code) for the one-route rule).
