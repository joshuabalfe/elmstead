# Design

## Context

See proposal.md — Why. A window's elevation is a rectangle: `windowDivision`
(`src/shared/geometry/window.ts`) tiles it with `Rect` frame/panes/bars that never overlap and whose
areas add up; the IFC `piece` helper extrudes each rect up. The void (`writer.ts` `opening`) is the
plan outline extruded up by `height`, oversized 10 mm past each face (`OPENING_CLEARANCE`). The plan
symbol (`drawWindow`) draws the full-width footprint, two glass lines and the bars the cut crosses;
the cut is `CUT_HEIGHT = 1200` mm above the storey floor (`src/shared/render/style.ts`). Coverings
(`covering.ts`) cut a rectangular hole per opening to `sill + height` and line it with straight
jamb/head returns. The round-trip (`roundtrip.ts`) expects rectangular volumes; its only curved paths
are a ±10% tolerance band for trees and measured ratios for full circles (downpipes, chimney pots) —
`polygonAreaRatio` is explicitly documented as not generalising. The wall-fit check
(`checks/model.ts`) compares `sill + height` with the wall's lowest top edge across the opening width.

## Goals / Non-Goals

**Goals:**

- An optional arched head on any wall window: full semicircle (`rise = width/2`) or segmental
  (`rise < width/2`), correct and agreeing in model, IFC, plan and 3D, on covered walls too.
- The whole glazing grid fans into the arch (owner's choice): bars continue into the head, panes clip
  to the arc, frame head follows the curve.
- A window without `arch` is byte-identical.

**Non-Goals:**

- Arched doors, roof windows or dormers (wall windows only).
- `arch` combined with `reveal` (mutually exclusive).
- Pointed/gothic, horseshoe or stilted arches (`rise > width/2`).
- **Low-sill arched windows whose plan cut falls in the head.** v1 requires the springing line at or
  above the plan cut, so the plan section stays rectangular and unchanged. Arc-aware plan drawing for
  cut-in-head windows is a later extension.
- A new element kind: an arched window is still a `window`.

## Decisions

### Shape — `arch: { rise }`, height stays the total to the apex

A window MAY carry `arch: { rise: Mm }`. The top `rise` of its `height` is a circular arch spanning its
`width`, springing from `height - rise`, apex at `height`. `rise` SHALL be more than 0 and at most
`width/2`; `rise = width/2` is a semicircle, less is segmental. `arch` excludes `reveal`.

- _Why height = total to apex:_ keeps `height`'s meaning and `OverallHeight` consistent. (The wall-fit
  check still needs an arched-aware revision — below — because the bounding box is too conservative.)
- _Why rise alone:_ the rise fixes the kind; an enum would be redundant state.
- _Schema mechanics:_ `ArchSchema` is `{ rise: PositiveMm }`. The cross-field rules (`rise ≤ width/2`,
  `arch` excludes `reveal`) are a `.refine` on **WindowSchema** (it alone sees `width`), as `DoorSchema`
  refines `sliding` and `WallSchema` refines `height`⊕`profile`. Refinements are enforced on parse but
  **not carried into the exported JSON Schema** (the zod schema is authoritative, per the existing
  comment at `schema.ts:71-73`); the change documents this.

### Geometry — clip the rect partition to the arc, integrate the areas

The arc spans the width with the given rise: radius `R = (rise² + (width/2)²)/(2·rise)`, centre on the
centreline at `springing - (R - rise)`. The opening's elevation shape is the rectangle
`width × springing` plus the circular-segment head under the arc.

`windowDivision` keeps its rect partition of the bounding box (grid panes/bars, frame sill/jambs) and
clips each piece to the arc. A piece wholly below the springing stays a `Rect`; a piece reaching into
the head is clipped by the arc — a vertical pane/bar gets an arc top, a horizontal bar in the head gets
arc-clipped ends. Clipping a disjoint partition keeps it disjoint, so the pieces never overlap and their
areas add up — for **both** semicircular and segmental arches.

The head is decomposed so the **inner** edge of the frame follows the curve too (a rect head clipped only
at its outer edge leaves a square inner line and glass that stops short of the curve): the glazing clips
to a **concentric inner arc** (`archInset(arch, frame)`: same centre, radius `R − frame`), the head frame
is a **concentric band** of constant _perpendicular_ width between the jambs (`archHeadBandOutline`), and
the jambs rise to the outer arc. A constant _vertical_ width would thicken the band at the steep jambs;
the radial inset keeps it even round the curve. Band between the jambs, jambs outside it: disjoint, no
overlap on a segmental arch.

A clipped piece's area is the integral of `min(top, arc(x)) - bottom` over its x-range (an `arcsin`
expression), **not** "rect minus a circular segment" — that shortcut is only valid for a full-width
piece and is wrong for every partial-width pane/bar. The total is `width × springing + segmentArea`.

- _Why clip, not a fanlight or columns-only:_ the owner chose the full grid continuing.
- _Why exact integrals:_ the round-trip and plan-vs-3D rely on exact areas; a polyline drifts.

### IFC — arched void and filling via a rotated extrusion

The void is the elevation profile (rectangle to the springing, arc to the apex) extruded **across** the
wall, `thickness + 2·OPENING_CLEARANCE` deep starting 10 mm outside a face — the same construction as
the pitched-wall body (`pitchedWallBody`, a rotated `IfcAxis2Placement3D`). `body`/`piece` only extrude
along Z, so a new rotated helper is required. The profile is an `IfcArbitraryClosedProfileDef` over a
**tessellated polyline** (`archOpeningOutline`, `ARCH_SEGMENTS = 64` straight steps across the width), not
a true IFC arc — the writer already meshes polyline profiles exactly (a covering's face is one). The
filling's head frame and head panes/bars use arc-clipped polyline profiles (`archClipRectOutline`) extruded
across their depth; pieces below the springing stay rectangular.
`OverallHeight` is `height`. A square window keeps its current rect void and `piece` path untouched.

- _Partitioning is per-instance:_ `windowPartitioning` takes the design only, shared by the instance and
  its type. An arched window's **instance** carries `USERDEFINED` (an arched grid is not a standard
  panel count); the shared **type** keeps its design-based partitioning. The helper takes an arched flag.

### Volume verification — the same tessellated polygons, so the round-trip is exact

The expected volume is the sum of the clipped piece **polygon** areas × depth (`outlineArea` of
`archClipRectOutline`), and the wall loses the opening's elevation **polygon** area × thickness
(`outlineArea` of `archOpeningOutline`), not `width × thickness × height`; `wallVolumes` and
`openingVolumes` gain the arched case. Because the writer extrudes the _same_ polyline outlines the
round-trip measures, web-ifc meshes them exactly and the meshed volume equals the expected volume — **no
measured tessellation deficit is needed** (the empirical full-circle machinery does not apply, and is not
reused). The chord error against the true arc is ~0.008% at 64 steps, invisible at building scale. The
**exact integrals** (`archClippedArea`, `divisionArea`) still govern the geometry's semantics and the
checks: a clipped grid's exact areas add up to the opening's exactly. Verify a correct arch passes while
a wrong rise or depth fails.

- _Implementation decision (27 Dec 2026):_ the proposal anticipated true IFC arcs with an empirically
  measured mesh deficit. Tessellating the arc into the polyline profile the writer already meshes exactly
  is simpler and de-risks the round-trip (no web-ifc tessellation to measure), at a sub-0.01% chord error.
  True IFC arcs (`IfcTrimmedCurve`/`IfcCompositeCurve`) are deferred; the polyline reads as a smooth head.

### Coverings — the hole and returns follow the arc

On a covered wall the covering hole's top edge follows the arc (not a straight line at the apex) and the
head return follows the curve; `coveringProfile`, `coveringBoxes`, `coveringArea` and `coveringVolume`
gain the arched case so the cladding is open exactly over the arched void. The motivating gable wall has
the green render covering, so this is required for the first window the change exists for.

### Plan — unchanged by the v1 restriction

v1 requires the springing line at or above the plan cut (`sillHeight + height - rise ≥ CUT_HEIGHT`), a
model check. The cut then always falls in the rectangular body, so `drawWindow`, the wall poché and the
full-width footprint are unchanged — no `plan-rendering` delta. (Without the restriction the cut could
cross the head, where the void is the arc's narrower chord and the symbol is not arc-aware; that case is
deferred.)

### Checks — rise range, glass in the head, arched-aware fit, plan-cut clearance

Schema enforces `0 < rise ≤ width/2` and `arch`⊕`reveal`. Model checks: the head leaves glass (the top
row's clipped panes have positive area — **every** top-row pane must leave glass, and a rise too small
to clear the head frame is rejected); the opening fits its wall **by its arc**, comparing `arc(x)` with
the wall top across the width rather than the bounding box (so a semicircle under a gable peak is not
false-rejected); and the springing clears the plan cut.

### Revisions, diff, plan-versus-3D, viewer

Still a `window`: the element-kind table, storey ownership, revisions and diff take it as any window.
The plan footprint is unchanged, so plan-vs-3D needs no new exemption (the gable storey is already
exempt for its pitched wall). The 3D viewer renders the arch from the IFC in the existing `glazing`/
`frame` colours (recognition is by colour, not shape) — no `ifc-viewer` delta.

## Risks / Trade-offs

- [Clipped-area integrals and arc-edge profiles are the hard part] → a dedicated fixture (semicircular,
  segmental, one-column, multi-row, horizontal-bar-in-head, shallow head) with exact pane-area
  assertions before the IFC work.
- [web-ifc arc tessellation deficit unknown] → measure it on the fixture; a bounded band or measured
  ratio; verify pass/fail before touching Elmstead.
- [Covering arched hole/return geometry] → fixture on a covered wall; verify covering volume round-trip.
- [v1 plan-cut restriction limits low-sill arches] → documented; arc-aware plan is the extension.
- [Byte-identity] → guard every new path on `arch`; keep the square void, `piece` rect path and
  `OPENING_CLEARANCE` exactly; scope the void refactor to arched windows only.

## Migration Plan

Additive optional field; no migration. Regenerate `schema/building.schema.json` with `npm run schema`
(the refine is not exported — noted). Update plan snapshots with `npx vitest run -u` only after
reviewing the diff (an arched window's plan must not move). Rollback is removing the field.

## Open Questions

- The exact IFC arc entity (`IfcArcIndex` in a polyline vs `IfcCompositeCurve`) and the measured mesh
  deficit — settle against web-ifc's round-trip on the fixture during apply.
