# Design

## Context

See [proposal.md](proposal.md) - Why. ELM-12's `Railing` stores a straight plan run, a rail height
and the walking-surface offsets at its ends. `src/shared/geometry/railing.ts` derives the rail line
and a post every ≤ 160 mm from the walking surface to the rail top; the IFC writer, round-trip and
plan all consume that. Every railing in the models today is free-standing.

Elmstead's main stair is a half-turn: the lower flight climbs on the plan-north side of the stair
spine (wall face `y = 7165`, run `x = 5450…8010`), the upper flight returns on the south side (face
`y = 6990`, run `x = 8010…6050`), and the half landing wraps the spine's rear end (`x = 8945`) in
the extension. The flights are 910 mm wide (owner), between the spine and, respectively, the party
wall and the bathroom's left wall. The owner's handrail is a normal spindle handrail: the rail runs
100 mm in from the spine side, with spindles standing on the treads and landing. The half landing
is its own storey; the upper flight and its stairs are in `storey-main-half-landing`.

The attic stair is stacked over it: the lower flight climbs towards the rear on the north side
(run `x = 6050…8010`, between the party wall face `y = 8075` and the spine line), and the upper
flight returns towards the front on the south side (run `x = 8010…6050`, between the spine line
and the ensuite wall face `y = 6075`). The attic half landing is a smaller storey inside the
extension, only about 1 m deep in front of its back wall at `x = 9025`. The spine line has no wall
above the ground floor, so the attic handrail follows the flights' outer walls instead.

## Goals / Non-Goals

**Goals:**

- One optional field on `Railing` that distinguishes a wall-fixed handrail from today's
  free-standing rail, with every existing model unchanged in JSON, IFC and snapshots.
- The three renderings agree: IFC body/type, plan symbol, viewer colour and round-trip volume.
- Elmstead's main and attic stairs gain continuous spindle handrails that follow the flights and
  wrap each half landing.

**Non-Goals:**

- Brackets or any other fixing geometry (the same choice as omitting door hinges and window
  handles); no `wallSide` field is needed because nothing is drawn to the wall.
- Curved rails: the turn is modelled as several straight runs, as ELM-12 prescribed.
- Handrails on the basement or rear-hall stairs, or a guard rail around the first-floor stair well.
- Any change to railing colour, viewer recognition, revision/diff handling or the element-kind
  table.

## Decisions

**Optional `mounting: "free-standing" | "wall"` on `Railing`.** Omitted means `free-standing`, so
every existing model serialises and renders byte-identically. A separate element type would repeat
the run, height and base fields and split the writer/plan/round-trip code for no gain; a boolean
`posts: false` would name a geometry detail rather than how the rail is fixed. `mounting` can gain
further values (a newel or a balustrade) without changing its meaning.

**Wall-mounted derives the rail only.** `railingGeometry` returns no posts when mounting is `wall`,
and its volume is the rail alone (3D length × 50 mm × 40 mm). The writer emits the same swept rail
solid and no post solids. Brackets are not modelled, so the body is a rail fixed 100 mm off a wall
in the model's coordinates; the IFC does not claim posts that are not there. This is the smallest
faithful change; a bracket body would need a stored wall side, bracket spacing and a second derived
solid for a detail smaller than a door hinge.

**`PredefinedType` is `HANDRAIL` for every wall-mounted railing.** The existing rule (equal bases =
`GUARDRAIL`) would label the level runs that cross a landing as guardrails, although they are part
of one handrail. Free-standing railings keep the base rule unchanged.

**Plan draws a wall-mounted railing as its line, without ticks.** Ticks mark derived posts; a
wall-mounted railing has none. Drawing bracket ticks would imply geometry the IFC does not have.
The line stays in `C.railing`, after walls and before stairs, and the group id is unchanged.

**Model the main-stair handrail as a spindle rail 100 mm in from the spine side.** The spine is
continuous past both flights and around the landing, so one path follows the climb; the outer walls
are three different walls and a rail around the landing's perimeter would leave the stair. The line
keeps the rail 100 mm in from the flight edge, with the derived posts (the spindles) standing on
the treads and landing. The path is six straight runs:

| Storey            | Id                                 | Plan run                        | Bases (mm) |
| ----------------- | ---------------------------------- | ------------------------------- | ---------- |
| ground            | `railing-main-stair-lower`         | `(5450, 7265)` → `(8010, 7265)` | 182 → 1641 |
| main half landing | `railing-main-stair-landing-left`  | `(8010, 7265)` → `(9045, 7265)` | level      |
| main half landing | `railing-main-stair-landing-end`   | `(9045, 7265)` → `(9045, 6890)` | level      |
| main half landing | `railing-main-stair-landing-right` | `(9045, 6890)` → `(8110, 6890)` | level      |
| main half landing | `railing-main-stair-transition`    | `(8110, 6890)` → `(8010, 6890)` | 0 → 182    |
| main half landing | `railing-main-stair-upper`         | `(8010, 6890)` → `(6050, 6890)` | 182 → 1459 |

The level runs are the half landing's storey floor, so their bases are omitted. The lower rail ends
at the half-landing level (1641 above ground), exactly where the landing runs start, so the two
elements join across the storey boundary. The 100 mm transition run is the approximation of the
handrail's bend at the foot of the upper flight: without it the level landing run and the sloped
flight rail would end at the same plan point 182 mm apart. It rises one riser over 100 mm; a real
bend is smoother, but ELM-12 has no curved rail. The upper rail then follows the pitch line to the
first floor (1459 above the half landing).

The riser used at flight feet is the stair's own: 1641 / 9 ≈ 182 below, 1459 / 8 ≈ 182 above,
rounded to the millimetre like the half-landing elevation. The 900 mm rail height and the 100 mm
offset are provisional; no owner measurement exists. They live as named constants in
`models/elmstead/shared.ts`, because both stairs use them, so a measurement changes one number.

**Model the attic-stair handrail as a spindle rail on the outer walls.** The spine line has no wall
above the ground floor, and the attic half landing is only about 1 m deep in front of its back wall
at `x = 9025`, so the rail follows the flights' outer walls instead: the first-floor party wall up
the lower flight and along the landing's north edge, the landing's back wall, then the ensuite wall
(the attic well's right wall above the attic floor) along the landing's south edge and up the upper
flight. The line runs 100 mm in from those walls, with the spindles on the treads and landing. The
path is six straight runs:

| Storey             | Id                                  | Plan run                        | Bases (mm) |
| ------------------ | ----------------------------------- | ------------------------------- | ---------- |
| first floor        | `railing-attic-stair-lower`         | `(6050, 7975)` → `(8010, 7975)` | 181 → 1450 |
| attic half landing | `railing-attic-stair-landing-left`  | `(8010, 7975)` → `(8925, 7975)` | level      |
| attic half landing | `railing-attic-stair-landing-end`   | `(8925, 7975)` → `(8925, 6175)` | level      |
| attic half landing | `railing-attic-stair-landing-right` | `(8925, 6175)` → `(8110, 6175)` | level      |
| attic half landing | `railing-attic-stair-transition`    | `(8110, 6175)` → `(8010, 6175)` | 0 → 181    |
| attic half landing | `railing-attic-stair-upper`         | `(8010, 6175)` → `(6050, 6175)` | 181 → 1450 |

The landing's wrap is a U round the inner corner of its back wall: the north run on the party
wall, the end run 100 mm in from the back wall, and the south run on the ensuite wall, which bounds
the landing there on the first floor below and continues as the attic well's right wall above the
attic floor. The lower rail's 1450 mm end base is the landing level above the first floor, and the
upper rail rises 1450 mm to the attic floor at `x = 6050`, where the attic landing begins. The
risers are 1450 / 8 ≈ 181 on both flights, rounded to the millimetre. The transition is the same
100 mm straight approximation of the bend as on the main stair.

**No new checks or stage-table entries.** `Railing` remains the same kind for the id walk,
revisions, diff and storey ownership; only its value shape and derived geometry change. The
existing non-zero-run check applies unchanged, and a wall-mounted run has no extra invariant the
model can check without referencing a wall.

## Treatment sheet

- **Shape.** Optional `mounting` enum on `Railing`; all lengths stay integer `Mm`. No new element
  type and no new storey collection.
- **IFC.** Same `IfcRailing`, contained in its storey; `HANDRAIL` when wall-mounted or sloped;
  body is the swept rail plus posts when free-standing and the rail only when wall-mounted;
  railing colour and round-trip volume follow.
- **Plan.** Same `railing` group, `data-id` and draw order; line with post ticks when free-standing
  and without them when wall-mounted; railing colour (already skipped by the plan-versus-3D
  comparison); no change to the drawing extent.
- **Viewer.** Unchanged: the IFC colour identifies railings; no plan recolour; hidden with its
  storey; included in shown bounds.
- **Checks.** Unchanged; no wall-side reference.
- **Colour.** No new colour.
- **Revisions and the diff.** `mounting` is a railing value; add/change/remove works as for any
  railing, with no table change.
- **Plan-versus-3D.** Still skipped by railing colour, so wall-mounted rails are exempt like every
  other railing.

## Risks / Trade-offs

- **A 100 mm transition is a visible kink at the foot of the upper flight** → document it as the
  straight-run approximation of a bend; the plan and 3D stay continuous, and no owner measurement
  depends on it.
- **The rail's 900 mm height and 100 mm offset are provisional** → named constants with comments;
  changing them changes only the model, not the pipeline.
- **No brackets in the IFC** → stated as a non-goal; the rail is still correctly positioned and
  typed. Brackets can be added later as a derived part without changing the stored shape.
- **The spindle rail sits 100 mm inside each flight** → the spindles stand within that line, so the
  clear width is about 140 mm less than the 910 mm flight; that is the normal footprint of a
  spindle handrail, and the flights themselves keep the owner's width.
- **Joints between straight runs overlap at corners** → the sections are small (50 × 40 mm); the
  existing plan symbol already draws each run separately, and the IFC body is per run. A mitred
  rail would need a new multi-segment element, out of scope.

## Open Questions

None that change the specs or tasks. The measured handrail height can replace the provisional
900 mm later, and whether to draw brackets is a follow-up. The main stair's rail is on the spine
and the attic stair's on its outer walls; moving either is a model-level choice that changes only
the run coordinates.
