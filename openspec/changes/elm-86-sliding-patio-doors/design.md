# Design

## Context

See proposal.md — Why. Today `DoorSchema` (src/shared/schema/schema.ts) has `swing` (optional,
defaulting to `{ hinge: start, side: left }` in the plan and the IFC) and `doorway` (a bare
opening). `drawDoor` (src/shared/render/plan.ts) draws the open leaf plus a quarter arc from
`doorGeometry`; `drawDoorGap` is the 3D wall-top symbol and stays. The IFC writer gives every
`IfcDoor` `SINGLE_SWING_LEFT/RIGHT` from its handing and every `IfcDoorType` `NOTDEFINED`.
`doorDivision` (src/shared/geometry/door.ts) already builds a glazed leaf with a solid lower
panel to `solidHeight`, so the photograph's bottom panel needs no geometry work.

The basement patio set (elm-83) is `window-patio-room-garden`, a window at sill 0, 2800 × 2100,
component `window-type-patio-slider` (frame 60, glazing columns [1,1,1,1], rows [1], bar 40):
four equal panels standing in for sliding leaves, chosen then because a door would draw a
swing arc sliding leaves do not have. No constraint references it (`patio-door-pair-width`
measures the existing garden door pair, untouched).

## Goals / Non-Goals

**Goals:**

- A door can say it slides: no swing arc on the plan, a sliding operation in the IFC, leaves
  drawn in their tracks.
- The basement patio set becomes that door, with the owner's ~450 mm solid bottom panel and
  glass above — four distinct leaves, each with a bar each way (four panes of 265 × 750 in a
  50 mm framework, owner 26 Dec 2026) — keeping its 2800 × 2100 opening at sill 0, in white PVC
  (owner, 26 Dec 2026).
- Nothing else moves: a door without `sliding` draws and writes exactly as today.

**Non-Goals:**

- Bifold or pivot operations, per-leaf ids or separate `IfcDoor` entities (one `IfcDoor` still
  carries the set, but its division builds each leaf's own framing), tracks as geometry,
  thresholds.
- Any change to the garden door pair, the dining picture window, the lantern or constraints.
- Viewer code: it renders the IFC and the plan SVG the pipeline produces.

## Decisions

- **Shape:** `Door.sliding: z.boolean().optional()`, refined so `sliding` excludes `swing` and
  `doorway`. A flag, not an operation enum: swing handing already lives in `swing`, and sliding
  is the only other operation any model needs today. Absent → today's behaviour, byte-identical.
- **Plan symbol (my call):** one leaf line per column of the design's glazing (two without a
  design), leaf i spanning its share of the opening extended by a 100 mm overlap at each end
  (clipped to the opening), drawn parallel to the wall at track depth (i+1)/(n+1) across the
  wall's thickness, with a short tick at each end for the leaf's thickness. No open leaf, no
  arc. Same `door` class and `data-id`, so ids, the diff and the viewer overlay keep working.
  The wall-top gap overlay (`renderWallTops`, doors: "gap") draws the same lines over its paper
  gap: a sliding door's leaves lie inside the opening, which that gap covers from above, so
  without them the viewer's top view reads a bare hole (found by looking, 24 Dec 2026).
- **IFC:** IFC4's enum has no bare `SLIDING`: `IfcDoor.OperationType` = `DOUBLE_DOOR_SLIDING`
  when `sliding` with more than one leaf (the design's columns), `SLIDING_TO_LEFT` for one,
  else the existing handing; `IfcDoorType` operation = the same sliding value when every door
  using the component slides, else `NOTDEFINED` (a type shared with swinging doors cannot
  claim one operation).
- **Checks:** the schema refine carries the incompatibilities; `glazedDoorIssues` already
  checks a glazed leaf's stiles, rails, solid panel and bars leave glass, unchanged for a
  non-sliding door; the sliding narrowest-leaf branch is the Real leaves bullet below.
- **Real leaves (owner, 24 Dec 2026):** the first build glazed the whole opening as ONE leaf with
  40 mm bars between the panes, which read as a monolith, and its horizontal cross bar was not
  wanted. A sliding door's glazing columns are now its leaves in `doorDivision` (`slidingLeaves`):
  the ratios share the leaf space with no bars between (`spans(leaf.w, columns, 0)`, last leaf
  snapped to the edge), each leaf a `glazedLeaf` of a single column — own stiles, head rail, solid
  panel and rows within — abutting stile to stile, so neighbours show a double stile like the
  photograph. Any leaf too small for its glass leaves the WHOLE door plain (the single-leaf
  fallback rule, applied set-wide); `glazedDoorIssues` tests the narrowest leaf across, rows
  unchanged. A sliding door without a glazing design keeps today's plain leaf. Review fix
  (24 Dec 2026): the check and the division share `slidingLeafSpans` (the snapped ratio widths),
  so they cannot disagree at the no-glass boundary with fractional ratios, and the message's
  width rounds to whole mm like every other check message.
- **The leaf's own grid (owner, 26 Dec 2026):** each leaf gets one horizontal and one vertical
  bar — four panes. Shown two shapes for the missing within-leaf columns, the owner chose
  `rowColumns` on `DoorGlazing`, mirroring the window field (over a sliding-only `leafColumns`):
  one ratios entry per row, refined to the row count, working on non-sliding doors too with no
  misuse rule. `glazedLeaf` gains the window's per-row path verbatim in rule (uniform grid →
  legacy rect-for-rect; else per-row verticals and bands segmented by the lower row, last segment
  unwidened); a sliding leaf's row without a `rowColumns` entry is a single pane, since its
  `columns` name the leaves. `glazedDoorIssues` counts the bars of the leaf's widest row across.
- **Patio numbers (owner, 23 Dec 2026; leaves 24 Dec; grid and framework 26 Dec 2026):** opening
  2800 × 2100 at sill 0, frame 60. Leaf space 2680 × 2040; four leaves of 670. Per leaf: stiles and
  head rail 50 (`railWidth`); solid panel 450; glass 570 × 1540 in two columns of (570 − 40)/2 =
  265 and two rows of (1540 − 40)/2 = 750, bar 40 each way — four panes per leaf, sixteen across
  the set, so 100 mm of double stile between neighbouring leaves. Four leaves of 700 in the plan
  symbol.
- **Slim framework (owner, 26 Dec 2026):** the side verticals go 100 → 50. Shown two shapes, the
  owner chose `railWidth` on `DoorGlazing` for the WHOLE leaf framework (stiles, head rail, and
  the default bottom rail when `solidHeight` is omitted) over a sides-only `stileWidth`: the head
  rail slims to match. Optional positive mm, default `RAIL_WIDTH` 100, so every other door —
  glazed or four-panel — is untouched; `glazedLeaf` and `glazedDoorIssues` read it, `fourPanels`
  does not. The patio's explicit `solidHeight` 450 keeps the panel.
- **PVC, not wood (owner, 26 Dec 2026):** the patio component carries `material: "pvc"`, so its
  framing and panels take the viewer's white PVC colours (`doorPvc` / `doorPvcPanel`) like the
  photograph's, instead of wood brown. Presentation only — the material requirement already
  says it SHALL NOT change geometry, frame, glazing or panels.
- **First use lives here:** the conversion needs the new field, so it lands in elm-86 (stacked
  on elm-85); elm-83's tasks record the pointer. The opening's id becomes
  `door-patio-room-garden` and the component `door-type-patio-slider`; the dining test's pins
  for the old window id are updated here.

## Risks / Trade-offs

- [Existing doors drift] → the sliding branch is guarded by the flag; a unit case pins a
  swinging door's plan symbol and IFC operation rect-for-rect / string-for-string as before,
  and the whole suite plus both revisions' builds run.
- [The symbol reads as a window] → leaf lines sit in tracks across the wall thickness with end
  ticks, unlike a window's two glass lines at mid-depth; looked at in the plan PNG and the
  viewer's plan overlay before sign-off.
- [One IfcDoor for four leaves] → the same stand-in the window used, now truthful about
  operation; per-leaf bodies would be a further change.
- [Schema drift] → `npm run schema` regenerates; the schema tests and `format:check` run.

## Open Questions

- None. The owner chose sliding leaves with the panel on 23 Dec 2026, knowing it needs the
  pipeline addition; the symbol and track depths above are my call, recorded here.
