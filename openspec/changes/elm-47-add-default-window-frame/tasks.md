# Tasks

## 1. The default

- [x] 1.1 Add `DEFAULT_FRAME_WIDTH` and `windowFrameWidth(design)` to `src/shared/geometry/window.ts` and use them in `windowDivision`; verify unit tests: no design, a design with no frame, a design with a 100 mm frame, and areas still summing to the opening's.
- [x] 1.2 Use `windowFrameWidth` in `src/backend/checks/components.ts` and check windows with no design (wall, roof and dormer); verify tests for a 90 mm wide window with no component and a 900 × 1200 one.

## 2. Output

- [x] 2.1 Confirm the IFC writer, round-trip, `dormerPartVolumes` and the plan symbols follow `windowDivision` with no further edit; verify a built model round-trips and a window with no component has four frame boxes and one smaller pane.
- [x] 2.2 Update the existing tests that assumed no frame (window, dormer, roof window, sill, plan and viewer) and regenerate the plan SVG snapshot; verify `npm test` passes.
- [x] 2.3 Run `npm run build` over every model and revision; verify round-trip and IfcOpenShell validation pass and no model has a window under 100 mm.

## 3. Docs and finish

- [x] 3.1 Update `docs/modelling.md` (what a window gets when its design has no frame), `docs/ifc.md` and `docs/rendering.md`; verify `npm run format:check` passes.
- [ ] 3.2 Put before and after pictures in the PR (a 3D close-up and a plan close-up); verify they show the frame.
- [x] 3.3 Run `npm test`, `npm run typecheck` and `npx openspec validate elm-47-add-default-window-frame`; verify all pass.
