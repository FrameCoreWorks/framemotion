# Method in detail

The skill gives the order and the rules; this file gives what each step needs when it applies. Read only the step you are on. Where the two differ, the skill's "Rules that settle the common doubts" win.

## Step 2: concept and storyboard

- **Examples, templates, inspiration, or no idea yet.** First show up to three matches from FrameMotion's library: the [brief index](../assets/motion-prompt-library/brief-index.json) type, the [gallery shortlist](../assets/motion-prompt-library/opus-gallery-shortlist.md) (mechanism, creator, film link) and the [reel starters](../assets/reel-starters/README.md); search the web only for gaps. A Studio original or starter can become a direction as it is; a gallery film is linked and adapted (Creative Studio: `skills/pipeline-core/references/ideation-method.md`).
- **Open brief.** Find the idea before the look: tell the user in one line which obvious motif, palette and move you set aside, and propose transformations invented for this brief (what becomes what), at most one using the category's defaults, labelled as the classic.
- **Advert or promo.** First decide the argument in [commercial motion](commercial-motion.md): audience, action, verified offer, benefit, friction and evidence, a few different concepts weighed internally, a hook with a payoff and a CTA that closes the shown action, recorded in the contract's `strategy`. Then test stopping power: what fills the screen in the first second and where the biggest change lands. A clever idea that stays small on screen loses to one that strikes, and an ad must also give a reason to choose this business (a result, a proof, a person), not only list services.
- **Pictures.** A reel for a local service, product or before-and-after needs the client's photos or footage, or [generated assets](generated-motion-assets.md) planned from the boards. Without them, say before building that a type-only reel is a weaker fallback and ask where the pictures come from.
- **The contract.** One communicative mechanism, the scenes on one master frame timeline with readable holds, exact copy and asset locks in one [motion contract JSON](motion-contract-json.md) file, with the [storyboard contract](../templates/motion-storyboard-contract.md) as the field checklist. Several aspect ratios are [formats](../assets/motion-scenes/README.md#formats) of one contract, not separate projects.
- **The gallery read.** Before presenting, even for a storyboard-only request, open the [gallery shortlist](../assets/motion-prompt-library/opus-gallery-shortlist.md) (one small file, never the full gallery shard), take its section for the brief type and name in one line the mechanism you take and its creator with the film link. It is a read, not a build, and is not postponed.
- **The user's concept keeps its mechanism.** A gallery match, stronger hook or argument they did not ask for is only a labelled optional suggestion. A requested length too short for readable holds is first answered with the shortest length that fits (Creative Studio: `skills/workflow-orchestrator/references/studio-contract.md`).
- **Presentation.** A storyboard table, not raw JSON; where the host composes native elements it may be a scene timeline of the same revision, a planning view, never the render (Creative Studio: `skills/pipeline-core/references/presentation-and-interaction.md`). Keep Confirmed, Proposed and Unknown explicit. Get approval of the identified revision before the first build; existing approval of it is enough.

## Step 3: motion design

Always: [After Effects craft](after-effects-craft.md) (named curves, a frame-based duration scale, one stagger, an overshoot policy; the user's After Effects terms mapped to code), [motion craft](motion-craft.md) for easing, durations, staggers, holds, rhythm and transitions, and [motion quality direction](motion-quality-direction.md) for references, style frames and a focused motion proof. Record the chosen values in the contract's motion system. The [scene logic check](dense-kinetic-reels.md#scene-logic-check-run-it-on-the-storyboard-and-again-on-the-frames): each object does its real job on its material, seen from the side that shows the result, and the next board grows out of that result; colours, type and objects come from the brand, never from a reference.

| When | Do |
| --- | --- |
| A dense brand showreel (chat hook, a carrier from the logo, kinetic offer boards, logo assembly) | [dense kinetic reels](dense-kinetic-reels.md) |
| A teaser, trailer or launch film in huge type on the beat | [kinetic launch films](kinetic-launch-films.md): beat sheet, energy targets, 4K master |
| The brief leaves the look open | derive it from the chosen idea with a [motion style](../assets/motion-styles/README.md) or its own values instead of asking brand questions |
| A product photo, a trend or a word-by-word hook | `photo-hero`, `line-chart` and word entries; keep a logo or offer tag on screen with persistent elements ([scene kinds](../assets/motion-scenes/README.md)) |
| A vertical ad | the [ad templates](../assets/motion-variants/README.md) (offer, product, testimonial) when their structure fits the idea, and `variants.py` for brand, language and format versions; another structure gets scenes of its own |
| A film of a product's interface | [product films](product-films.md) and the `device` scene kind with the user's screenshots |
| Music or voice-over | the [sync tool](../assets/motion-sync/README.md) for the beat grid and captions; a song's words: [lyric timing](../assets/motion-sync/README.md#lyric-timing) |
| Realistic objects, products, hands, close-ups or photographic light, and none supplied | [generated cut-out assets](generated-motion-assets.md) planned from the storyboard, one object per image with its transparency route for the named generator; offer ready prompts or, with an approved connected generator, make them. Never draw realistic objects or hands in code; light effects are asked for on black with no backing plate |
| A motion effect on a website as the reference | measure it with the [web motion probe](../assets/web-motion-probe/README.md) (needs a shell and a browser) and take values, not code: never copy the site's code, assets or text |
| A technique named in the brief ("morph match cut") | look it up in the [technique atlas](../assets/technique-atlas/README.md) after the HyperFrames registry, then write it from the brief, never from its card |
| Technique for a chosen idea | the library's [brief index](../assets/motion-prompt-library/brief-index.json) and at most three records from the [motion prompt library](../assets/motion-prompt-library/README.md), including the 703-film [gallery](../assets/motion-prompt-library/README.md#opus-55-gallery); not a source of directions: name the mechanism, credit the creator's post, never paste a source prompt |
| A prompt to paste into another coding agent | first open the library's README with the file tool and follow [writing a prompt for a coded film](../assets/motion-prompt-library/README.md#writing-a-prompt-for-a-coded-film), then the [gallery shortlist](../assets/motion-prompt-library/opus-gallery-shortlist.md); never grep the full gallery shard |
| Where is the knowledge on ... | the [motion compendium](motion-compendium.md) maps motion knowledge, ad creative, tools and licences |

## Step 4: runtime

- **Shell, Node.js, FFmpeg and a browser** (Claude Code or another shell host): client reels and ads are HyperFrames compositions, planned with the [reel board system](reel-board-system.md) and built as [client reels in Claude Code](claude-code-reels.md) says (owner decision 2026-10-12). Engines supply single scenes, or a whole small piece.
- **ChatGPT Work:** when the check finds Node.js, FFmpeg, Chromium and the npm registry, offer to install the pinned CLI for this session and use the same route ([runtime map](runtime-map.md#3-default-route-per-column), owner test 2026-10-14).
- **Anything else** starts from the host with the [runtime map](runtime-map.md). Preserve an explicit user choice or a working project; otherwise recommend the simplest suitable stack from the [runtime selection](code-based-motion-graphics.md#runtime-selection) and the [toolkit routing table](motion-toolkit-routing.md#choose-by-the-required-result).
- **No shell and no code execution:** switching on a shell may be offered as an extra option, never as the only way forward.

## Step 5: build

Implement only when authorized and capable, from the approved contract, with shared preview and export state. Declare scenes with the [scene kinds](../assets/motion-scenes/README.md) where they fit, so the contract alone drives the preview and the Remotion render; write custom scene code only for the rest. Work as a motion designer, a film editor and a composer at once; corrections re-render only the changed part and splice it in ([reel workflow](reel-workflow.md)).

Starters when no project exists: for a client reel in HyperFrames a [reel starter](../assets/reel-starters/README.md) whose job matches the brief; the [GSAP motion starter](../assets/gsap-motion-starter/README.md) for HTML; the [Remotion kinetic type starter](../remotion/assets/kinetic-type-starter/README.md) for React/TypeScript; the dependency-free [frame starter](../assets/code-motion-starter/README.md). Both runtime starters read the same `motion-score.json` contract.

## Step 6: review

- Check generated assets with the [asset check](../assets/motion-assets/README.md) before compositing, and their edges in the rendered film at peak zoom.
- Plan change inside each board too, not only between boards. Compare the reel with the user's reference reels or the [board system](reel-board-system.md#2-motion-that-keeps-going) measurements: full-frame changes, scale changes, the largest moment.
- The [development review](motion-development-review.md) asks about idea, composition, rhythm, cause, signature, physical logic and ending; restraint is not a defect.
- Page chrome: the visible-text audit warns `page-chrome` for C1 to C4 and C6; the full checklist and precedent moments are in its [review references](../assets/motionmaxxing-qa/README.md) (adapted from motionmaxxing, Apache-2.0).
- Deliver through `acceptance.py --pack`; for a HyperFrames or hand-written composition add `--copy` with the locked copy and `--motion-activity` with the measurement. A valid export or a contract-only score never passes the picture or the viewing.
- Then deliver the editable project, the exports actually produced and the remaining limits.
