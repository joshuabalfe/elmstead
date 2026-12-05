# Design

## Context

See [proposal.md](proposal.md) for why. The parts this builds on:

- **Element kinds.** `StoreySchema` in `src/shared/schema/schema.ts` lists the storey collections;
  `STOREY_KINDS` in `src/shared/schema/kinds.ts` drives the id walk, revisions and the diff, and its
  type fails if a collection is missing. The id walk in `src/shared/schema/ids.ts` is the only
  enumeration of node kinds.
- **Derived compound elements.** A dormer is one model value whose front wall, cheeks, roof and
  window are derived by `src/shared/geometry/dormer.ts` and written as one proxy aggregating its
  parts. A stair is similar: an `IfcStair` container with no body, its flights and landings
  aggregated. Both are the precedent for a truss.
- **Prismatic geometry.** `DormerSolid` is a closed profile with an origin and orthonormal X/Y/Z
  frame, extruded along Z. The writer turns it into an `IfcLocalPlacement` plus an
  `IfcExtrudedAreaSolid`. A beam and a truss member are the same kind of prism.
- **IFC.** The writer maps roofs to `IfcSlab` `ROOF`, railings to `IfcRailing`, and dormers to an
  `IfcBuildingElementProxy` with derived GlobalIds. Shared `Tag`s are summed by the round-trip.
- **Plans.** The plan cuts at 1200 mm and draws no roofs or roof windows; a dormer is a deliberate
  indication. **Viewer** units are a storey or `roof:<storey>`; scene items are matched to model
  ids by IFC `Tag`; `storeyTop`, `shownPlanExtent` and `shownHeightRange` decide framing.

The example cottage gains one demo collar truss in the middle of its attic; Elmstead is not changed.
Tests use a fixture that carries a beam and a truss as well.

## Goals / Non-Goals

**Goals:**

- One `beam` type for a straight rectangular member at any angle, and one `truss` type for the
  A-shaped collar truss Elmstead needs.
- Every dimension derived from the stored values in one shared geometry module per type, so the
  checks, writer, round-trip, plan and viewer cannot disagree.
- Correct IFC: `IfcBeam` for a beam, and an `IfcElementAssembly` (`TRUSS`) of three `IfcMember`s for
  a truss.
- Models without beams or trusses stay byte-identical.

**Non-Goals:**

- Other truss families (king post, queen post, Fink, attic, scissor), columns, connections, joints,
  loading or structural analysis.
- Hosting a truss on a roof plane, or checking its chords against a roof underside; heights are
  explicit.
- Constraint points on beams or trusses, and plan dimensions or schedules for them.
- A boolean union of the truss members at their joints.

## Decisions

### 1. Two element types, not one

`beams` and `trusses` are separate optional storey arrays. A beam is a single straight member. A
truss is one element with derived parts, like a dormer or stair.

_Alternatives considered:_

- **A wall or slab.** A wall is a vertical extrusion; a beam lies at any angle. A slab is a floor:
  it exports as `IfcSlab` `FLOOR`, draws as a floor fill, and the viewer treats its top as a floor.
  Neither can describe a sloped structural member without lying in the IFC and the plan.
- **A furnishing.** Furnishings are twelve catalogue kinds with derived furniture shapes; there is
  no beam or truss kind, and they export as `IfcFurniture` or `IfcSanitaryTerminal`.
- **Three beams for a truss.** This renders, but the truss loses one identity: three model ids,
  three diff entries and three unrelated IFC elements. The collar's length would also have to be
  worked out by hand from the chord lines. A truss value derives it once and exports as one
  assembly.

A general `member` type with a role would cover more variants, but it adds a taxonomy without a
current need. The beam already covers level and sloped members; the truss covers the one assembly.

### 2. Beam geometry: a top face and a section

A beam stores `start` and `end` plan points, `startTop` and `endTop` heights (the top face at each
end), a horizontal `width` and a `depth` square to the top face. Plan heights are relative to the
storey floor.

For plan run `L`, rise `R = endTop - startTop`, 3D length `S = √(L² + R²)` and slope angle
`θ = atan2(R, L)`:

- the **top face** is the line from `(start, startTop)` to `(end, endTop)`;
- **width** is horizontal, perpendicular to the plan run, centred on it;
- **depth** is measured square to the top face, downward in the vertical plane of the run; the
  vertical drop is `depth / cos θ`;
- the **ends are plumb**, so the top face covers the whole plan run.

In the side plane, the profile is `(0, 0)`, `(L, R)`, `(L, R − depth/cos θ)`,
`(0, −depth/cos θ)`, a parallelogram. It is extruded `width` across the run, with the origin shifted
`−width/2` across the plan line so the member is centred. Its volume is `S × width × depth`.

A zero plan run would leave the width's direction undefined; the checks reject it. Columns are out
of scope.

_Why the top face?_ A rafter's top is set to the roof underside and a beam's top is its
setting-out line. One datum across both new types keeps `baseTop`, `apexTop` and `collarTop`
consistent.

### 3. Truss geometry: two chords and a collar

A truss stores plan `start`, `end` and `apex` points, `baseTop` and `apexTop` for the top chords'
top faces, `collarTop` for the collar's top face, and one `width` and `depth` shared by all three
members. `start`, `end` and `apex` must be collinear in plan, with the apex strictly between the
feet.

- The **top chords** are beam-like prisms from the foot top to the apex top. Each uses the section
  in decision 2, with its own `L`, `R` and `S`.
- The **collar** is a horizontal prism. Its top face is at `collarTop`, its underside at
  `collarTop − depth`, and it spans between the points where each chord's top line reaches
  `collarTop`. Its length `Lc` is the plan distance between those two points.
- The A is open below the collar: the chords continue from the feet to the apex, and the collar
  crosses them below the apex.
- All three members are centred on the truss's vertical plane and share `width`; their `depth` is
  square to their own top faces (vertical for the collar).

The top chords and collar are separate prisms. At the apex the chord ends are plumb; the collar's
ends sit inside the chord bodies. The members may overlap at these joins, and no boolean is
performed. The round-trip sums the three part volumes, so it matches the IFC meshes without needing
a union.

The truss's summed part volume is `S₁ × width × depth + S₂ × width × depth + Lc × width × depth`.

The checks require `apexTop > baseTop`, `baseTop + depth < collarTop < apexTop`, and the plan
collinearity above. A future change can host a truss on a roof plane; this one keeps heights
explicit so a truss can span a room without a roof reference.

### 4. IFC mapping

- **Beam:** one `IfcBeam` (`BEAM`), contained in its storey, `Tag` and `Name` from the model id
  and name, body the prism from decision 2, styled `structure`.
- **Truss:** one `IfcElementAssembly` (`TRUSS`), contained in its storey, with no body. It
  aggregates two `IfcMember`s (`RAFTER`) for the top chords and one (`COLLAR`) for the collar. Every
  member carries the truss's `Tag`, a derived GlobalId and a derived `Name`
  (`truss-attic start chord`, `truss-attic end chord`, `truss-attic collar`), and the `structure`
  style. The assembly's `Tag` is its id.

`DormerSolid` becomes a generic `PrismSolid` (same fields, a neutral name) and the writer's
`dormerFrame`/`dormerBody` become `prismFrame`/`prismBody`, used by the dormer, beam and truss. The
dormer's output is unchanged.

A new `structure` entry in `STYLES` and `C` is at least 0.02 in RGB distance from every other entry,
so the viewer's `styleOf` recognises beams and trusses and plan style leaves them alone. The plan
colour is also clear of wall, room and paper, so the plan-versus-3D comparison skips them.

The round-trip adds a beam's `S × width × depth` and a truss's summed part volumes under its id.
The existing shared-`Tag` accumulation covers the truss members; no new comparison rule is needed.

### 5. Plan

The plan draws structural members after walls and openings, before dormers and furnishings, in
`C.structure`. Each member's whole plan footprint is solid when any part of it is at or below the
1200 mm cut, and dashed when it is wholly above it. A truss draws its two chords and collar as three
members inside one group.

Each element is one SVG group with `class="beam"` or `class="truss"` and `data-id` its id. The
members' plan footprints, including their width, join `makeView`'s extent through a new `structure`
option: `renderPlan` passes it, while `renderFloor` and `renderWallTops` leave it off so the viewer's
plan overlay keeps the extent it had. No dimensions, labels or ids are added beyond the standard
`--ids` label.

### 6. Viewer

Beams and trusses belong to their storey's unit. All their IFC parts carry the element's `Tag`, so
`assignItems` places them with the storey and Diff mode gives every part the element's status; no
`roof:<storey>` split and no roof propagation.

`storeyTop` adds a beam's highest top and a truss's `apexTop`. `shownPlanExtent` adds each member's
plan footprint, including its width. `shownHeightRange` adds those tops and the lowest structural
underside (the beam's or chord's bottom, or the collar's underside), so a member hanging below the
floor is not cropped. The structure colour is recognised in 3D and plan style, the plan overlay does
not draw structural members, and the comparison ignores the colour.

### 7. Checks

- A beam's plan run is greater than 0 mm.
- A truss's `start` and `end` are distinct.
- A truss's apex is on the start–end line within 1 mm and strictly between the feet.
- A truss's `apexTop > baseTop` and `baseTop + depth < collarTop < apexTop`.

No overlap checks: structural members may meet or cross at joints, unlike dormers or roof windows.

### 8. Tests and fixtures

A committed test fixture at `tests/fixtures/structural.ts` carries a level beam, a sloped beam and a
collar truss on one storey. Tests cover the schema, id walk, revisions and diff, helpers, checks,
geometry volumes, IFC entities and GlobalIds, round-trip, plan SVG groups and colours, viewer framing
and diff. The fixture can be built with `npm run all tests/fixtures/structural.ts` for a visual
check; its `out/` files are ignored. The example cottage also gets one demo collar truss in the
middle of its attic, so its plan and IFC output change; every other existing model output stays the
same. Docs update modelling, IFC and rendering.

## Risks / Trade-offs

- **Only one truss shape.** → The type is deliberately a collar truss; other families can be added
  later without changing the beam.
- **Joints are not booleaned.** → The three prisms may overlap at the apex and collar ends; the
  round-trip sums part volumes, and the drawings show the parts. A mitre or gusset is out of scope.
- **No roof check.** → The author can set heights that do not meet a roof. → A later change can
  add a roof reference or check; the Elmstead truss will be placed against its known roof.
- **Plan shows whole footprints solid/dashed rather than exact cut slices.** → This is a
  drawing-level simplification; the 3D geometry is exact.
- **`IfcElementAssembly` support varies in IFC tools.** → web-ifc writes and re-opens it; the
  members remain valid `IfcMember`s if a tool ignores the assembly.
- **No constraint points or schedules.** → Explicit non-goals; the id kind still makes the
  elements addressable by revisions and the diff.

## Migration Plan

No migration. The new storey arrays are optional, `schemaVersion` stays 1, and a model without
them serialises as before. `npm run schema` regenerates `schema/building.schema.json`. The example
cottage gains one truss in its attic, so its plan and IFC output is regenerated; no other existing
model is edited.
