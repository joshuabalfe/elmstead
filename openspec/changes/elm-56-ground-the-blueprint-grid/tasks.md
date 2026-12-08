# Tasks

## 1. The grid on the ground

- [ ] 1.1 In `src/frontend/scene/effects/blueprint-pass.ts`, delete the upright grid from `paper()` and the uniforms that serve it (`uWallP`, `uWallN`, `uWallR`), and draw the ground grid whenever the ray points down and meets the plane ahead (`dir.y < 0 && t > 0`) with no angle threshold. Verified by `npm run typecheck` and blueprint pictures with `?camera=4,1.6,7,4,0.6,-3` (eye level) and `?camera=4,-2,8,4,1,-3` (from below): no grid above the horizon or over the building.
- [ ] 1.2 Replace `gridLevel`'s single worst-axis cull with a per-axis screen-spacing fade (`smoothstep(4·pixelRatio, 12·pixelRatio, pixels per cell)` per axis, the larger axis coverage wins) and keep the four metre levels in `gridOn`. Verified by pictures from `?style=blueprint` at `?view=sw`, `?view=top`, `?camera=4,1.6,7,4,0.6,-3`, `?camera=-20,0.4,20,4,0,-3` and `?camera=-6,1.2,8,3,0,-2`, at pixel ratios 1 and 2: lines on the ground converging to the horizon, no band of ungridded paper in the foreground, no bright band at the horizon.
- [ ] 1.3 In `src/frontend/scene/effects/blueprint.ts`, replace `FrameTracker` with a two-field frame state (`gridY` from `EffectContext.groundY`, `xray` from `EffectContext.xray`) and remove the per-frame `scene.traverseVisible`; update the file comments that describe the upright grid. Verified by `npm run typecheck` and the grid-height tests in `tests/viewer-styles.test.ts` still reading the ground level with `window.__elmsteadGridY()`.

## 2. Tests and documentation

- [ ] 2.1 Update the blueprint paper/grid test in `tests/viewer-styles.test.ts` so its luma-step thresholds match the new pictures, and assert the grid is drawn on the ground in the default view. Verified by `npx vitest run tests/viewer-styles.test.ts`.
- [ ] 2.2 Add a blueprint test at eye level (`?camera=` just above the ground, looking at the building): grid lines below the horizon, no luma steps in a sky band above it. Verified by the same file.
- [ ] 2.3 Add a blueprint test from below the ground level: no grid over the paper. Verified by the same file.
- [ ] 2.4 Update `docs/rendering.md`: replace the "Paper and grid" description of the upright plane and the "wall grid" limit with the ground-only behaviour, and describe the per-axis fade. Verified by reading the section against the shipped shader and `npm run format:check`.

## 3. Integration

- [ ] 3.1 Run `npm run test:changed`, `npm run typecheck` and `npm run format`; every group the diff can affect passes and the tree is formatted.
- [ ] 3.2 Take before/after pictures with the `inspect-the-rendered-output` skill — blueprint `?view=sw`, eye level, a grazing angle and from below — and put them in the PR description with the query strings, not in the branch.

## Workflow follow-up

- Open the pull request as a draft now that ELM-56 is taken, titled `ELM-56: Ground the blueprint grid` (AGENTS.md asks for the number to be registered as soon as it is chosen).
- Sync `elm-52-add-viewer-visual-styles` into `openspec/specs/ifc-viewer/spec.md` (or archive it) before this change is archived; the archive step refuses these MODIFIED requirements until then.
- Archive this change after it is merged and the specs are synced.