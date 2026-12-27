# Design

## Context

See proposal.md — Why. Today a window's elevation is a rectangle: `windowDivision`
(`src/shared/geometry/window.ts`) returns frame, panes and bars as `Rect`s, and the IFC `piece`
helper extrudes each rect up. The opening void (`writer.ts` `opening`) is the plan outline
(`openingProfile`) extruded up by `height`. The only shape variant is the splayed reveal, which bends
the jambs in plan. The plan symbol (`drawWindow`) draws the full-width plan footprint plus the glass
lines and the bars the cut crosses. The round-trip volume check already has a curved-shape path
(`ExpectedVolume`, `polygonAreaRatio`) for web-ifc meshing circles as polygons, used by trees.

## Goals / Non-Goals

**Goals:**

- An optional arched head on any wall window: full semicircle (`rise = width/2`) or segmental
  (`rise < width/2`), correct and agreeing in the model, IFC, plan and 3D.
- The whole glazing grid fans into the arch (owner's choice): vertical and horizontal bars continue
  into the curved head and panes clip to the arc.
- A window without `arch` is byte-identical to today.

**Non-Goals:**

- Arched doors, roof windows or dormers (wall windows only).
- Combining `arch` with `reveal` (mutually exclusive for now).
- Pointed/gothic, horseshoe or stilted arches (`rise > width/2`); only circular arcs up to a semicircle.
- A new element kind: an arched window is still a `window`.

## Decisions

### Shape — `arch: { rise }`, height stays the total to the apex

A window MAY carry `arch: { rise: Mm }`. The top `rise` of its `height` is a circular arch spanning its
`width`, springing from `height - rise`; the apex is at `height`. `rise` SHALL be more than 0 and at
most `width/2`. `rise = width/2` is a semicircle; less is segmental. `arch` excludes `reveal`.

- _Why height = total to apex:_ keeps `height` meaning what it means for a square window, so the
  existing "openings fit their wall" check (sill + height) is unchanged, and the grid divides the full
  height as it does today. Alternative — height = rectangular body, rise added on top — rejected: it
  forks the meaning of height and the wall-fit check.
- _Why rise alone, no type enum:_ the rise fixes the kind (semicircle at width/2, segmental below); an
  enum would be redundant. Alternative — `{ type, rise }` — rejected as redundant state.

### Geometry — one circular arc, the grid clipped to it

The arc spans the width with the given rise. Its radius is `R = (rise² + (width/2)²) / (2·rise)` and
its centre lies on the window's centreline at `springing - (R - rise)` (below the springing for a
segmental arch, on it for a semicircle). The model keeps the arc exact (centre, radius, springing),
not a polyline.

`windowDivision` gains the arch: rows divide the full height and columns the full width as today; a
piece lying wholly below the springing stays a `Rect`; a piece reaching into the head carries the
shared arc as a clip, so its top edge is the arc instead of a straight line. The frame's head becomes
a curved member following the arc (frame width `f`), the jambs run to the springing, and the sill is
unchanged. A piece's area is its rect area less the circular segment above the arc (exact), so volumes
still add up.

- _Why clip rather than a separate arched pane:_ the owner chose the full grid continuing, so the head
  is the same grid clipped, not a single fanlight. Alternative — single arched light or columns-only —
  rejected by the owner's choice.
- _Why exact arc, not polyline:_ the round-trip volume check and the plan-versus-3D comparison rely on
  exact areas; a polyline would drift. The IFC writes a true arc and the check accounts for web-ifc's
  meshing (below).

### IFC — arched void and filling, true arc profiles

The void becomes the window's **elevation** profile (rectangle from sill to springing, circular arc
from springing to apex) extruded **through the wall thickness**, rather than the plan outline extruded
up. Because `arch` excludes `reveal`, the elevation is constant through the wall, so this is a clean
`IfcArbitraryClosedProfileDef` over a composite curve (straight lines + `IfcArcIndex`/`IfcCompositeCurve`).
The filling's head frame and the head panes/bars use arched-top profiles extruded by their depth;
pieces below the springing stay rectangular. `IfcWindow.OverallHeight` is `height` (to the apex).

- _Volume verification:_ web-ifc meshes an arc as a polygon, so the expected volume uses the existing
  curved-shape path (`ExpectedVolume` / `polygonAreaRatio`) with the arc's segment count, exactly as
  trees do. The model's analytic area (rect less circular segment) is the reference.

### Plan — unchanged

The arch is above the plan cut. The plan footprint (`openingOutline`) is the full-width rectangle
through the wall, unchanged by the arch; `drawWindow` draws that outline, the glass lines and the bars
the cut crosses, all in the rectangular body for the windows we model. No `plan-rendering` delta. The
cut passing through the head (a low-sill, tall-arch window) is handled by the existing cut logic
clipping the bars; the footprint stays full width.

### Viewer — renders the IFC arch

The 3D viewer shows the arch from the IFC through Fragments; the arched pieces use the existing
`glazing` and `frame` styles, so the viewer recognises and recolours them as it does any window. The
plan-style overlay draws from the unchanged plan geometry. No `ifc-viewer` delta and no new colour.

### Checks — rise range and glass in the head

Schema validation enforces `0 < rise ≤ width/2` and `arch` excluding `reveal`. A model check ensures
the arched head still leaves glass: the top row's clipped panes have positive area (the arc must rise
above the head frame and the top bar). The opening fits its wall by its total height — the existing
check, unchanged.

### Revisions, diff, plan-versus-3D

An arched window is still a `window`: the element-kind table, storey ownership, revisions and the diff
take it as any window (a changed arch is a changed window). The plan footprint is unchanged, so the
plan-versus-3D comparison still compares the storey — no new exemption.

## Risks / Trade-offs

- [Grid-clipping geometry is the hard part] → a dedicated fixture (semicircular, segmental, one-column,
  multi-row, narrow head) with exact pane-area assertions before the IFC work; reuse `spans`.
- [web-ifc arc meshing mismatches the analytic volume] → use the existing curved-shape expected-volume
  mechanism; verify the round-trip on the fixture before touching Elmstead.
- [Plan cut crosses the head on a low-sill window] → the footprint stays full width; verify the symbol
  with a fixture whose cut is in the head; keep the plan delta-free only if the symbol is unchanged.
- [Arch + reveal would compound two shape variants] → excluded by a schema rule; revisit only if asked.

## Migration Plan

Additive optional field; no migration. Regenerate `schema/building.schema.json` with `npm run schema`.
Update plan snapshots with `npx vitest run -u` only after reviewing the diff (an arched window's plan
should not move). Rollback is removing the field; no stored model uses it until the gable window adopts it.

## Open Questions

- The exact IFC arc entity (`IfcArcIndex` within a polyline vs `IfcCompositeCurve` of line/arc segments)
  and the arc's mesh segment count — settle against web-ifc's round-trip on the fixture during apply.
- The `IfcWindowType` partitioning enum for an arched grid (likely USERDEFINED) — settle during apply.
