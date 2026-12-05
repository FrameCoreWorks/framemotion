# Handover 2026-12-05: physics starter (FrameMotion 0.16.0)

Trigger: owner request "wprowadź ten React Three Rapier" after a review of the repo (MIT, 2.2.0, last commit 2025-11-03, 1.9k stars).

- Done: `remotion/assets/physics-impact-example/` (Rapier 0.19.2 baked per frame, `@remotion/three`), a Physics paragraph in `references/workshop/3d.md`, pointers, NOTICE, changelog.
- Decision: the library itself is not used in the render path (live `<Physics>` follows wall-clock time, Remotion renders out of order). It is the named route for interactive web pages. If the owner wants it as a dependency anyway, a paused `<Physics>` stepped manually per frame would need the same bake to be repeatable.
- Not done: full encoded film, Mac render, Blender simulation comparison, an engine registry entry. `SKILL.md` is at its byte budget (51946 of 52000); no change there.
- Evidence: type check and six control frames in the Claude cloud sandbox. Everything else `NOT_RUN`.
