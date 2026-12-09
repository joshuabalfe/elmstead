# Design

## Context

ELM-29 added the winder as a stair segment and deliberately restricted it: a winder is the first
segment, followed by a flight, because the riser at its exit edge belongs to that flight. It left
the top of a stair for a later change and recorded the levels rule: a winder owns its entry and
interior riser lines, a flight owns its start edge, and the totals are the flights' and winders'
risers.

Elmstead's basement stair turns through winder treads at both ends. Its rear hall is not a
half-way level: the owner gave four steps down from the lobby to the rear hall and ten steps on to
the basement, and the existing 1.8 m back door's head sits exactly at the underside of a 150 mm
floor slab at −600 mm — the street and `groundLevel`. That fixes the rear hall at −600 mm, not the
−729 mm a 4:10 split of the provisional 2550 mm would give.

The pipeline currently enforces winder-first in `checkWinders`, and the geometry, IFC writer and
round-trip assume a winder's treads rise above its base (`WinderLevel`, `stairWinder` in
`src/backend/ifc/writer.ts`, and the expected volume in `src/backend/ifc/roundtrip.ts`).

## Goals / Non-Goals

**Goals:**

- Say a winder at the top of a stair, and a stair that opens and closes with winders, in the
  schema, checks, IFC, plan and viewer, with the renderings agreeing.
- Keep every existing model's output unchanged.
- Model Elmstead's rear-hall storey and its two stairs honestly.

**Non-Goals:**

- A winder in the middle of a stair (between two flights), after a landing, or two winders in a
  row. The checks keep those as errors.
- Unequal fan angles, a winder soffit, headroom checks, or automatic upper-slab openings.
- Re-measuring the basement level; it stays at its provisional −2550 mm.

## Decisions

### 1. A winder may open, close, or do both; never sit in the middle

The segment-order rule becomes: a winder is first, last, or both; a first winder is followed by a
flight; a last winder is preceded by a flight. This is the minimal relaxation that lets
`winder → flight → winder` be one stair. The adjacent flight owns the riser at a winder's exit edge
when the winder opens, and the winder owns the riser at its exit edge when it closes; no edge has
two owners.

### 2. Levels: a closing winder's treads start at the flight's arrival

`stairLevels` gains a `closing` flag on `WinderLevel`, true when the winder is the stair's last
segment. The winder's `base` and `top` stay the walk of the segments: base is the previous
segment's top and top is `base + risers × riser`. The treads differ:

- opening winder: tread k at `base + k × riser` (k = 1…N); the last tread is the following flight's
  base.
- closing winder: tread k at `base + (k − 1) × riser`; the first tread is the preceding flight's
  top, the last tread is one riser below the storey, and the final riser at the exit edge reaches
  the storey.

So a closing winder's first tread is the surface the flight lands on, and its top is the storey
above. Total risers are unchanged: the sum of the segments' risers. There is no extra implicit
riser (unlike a top landing), because the winder's `risers` already counts the final one.

### 3. IFC: closing tread solids start one riser below the base

The writer places a winder at `level.base` and extrudes tread k's polygon from there by `k × riser`
(opening). For a closing winder it places the solids at `level.base − riser` and extrudes the same
`k × riser`; tread k's top is then `base + (k − 1) × riser`, as the levels say, and its solid
still has positive height. The first tread's solid is a riser-height block whose top is the flight's
arrival level. The expected round-trip volume is unchanged in form: `Σ area_k × k × riser`, so the
verification rule states the walking index rather than "height above the base".

The stair type: one winder at either end with one flight and a 90° turn is `QUARTER_WINDING_STAIR`;
a winder, a flight and a second winder with both turns 90° is `TWO_QUARTER_WINDING_STAIR`; anything
else with a winder is `NOTDEFINED`. The 1° tolerance stays as in ELM-29.

### 4. Plan and viewer need no new drawing path

The plan already draws any winder's fan and ends its arrow at the exit-edge middle when no flight
follows. The viewer's banding sums winders' risers regardless of position. No colour, storey
collection or revision handling changes; the upper slab's opening remains the model's business.

### 5. Elmstead: rear hall under the half landing, both stairs beneath the main stair

- New storey `storey-rear-hall` at `streetFloor.elevation` (−600), ordered before the street
  storey. The stair check accepts any storey at the next elevation, so the basement's external stair
  to the street and its internal stair to the rear hall both pass; the order keeps the levels read
  bottom-to-top.
- Its floor slab is the rear hall under the main half landing (the core's rear-east area and the
  extension), less the notch where the basement stair sits, plus the lower straight hall where the
  four steps land. The owner's 2 m depth is still measured between the extension's right and party
  walls, and the landing is 2.65 m wide from the half landing's front edge to the extension rear
  wall (owner), so the extension projects 1.81 m rather than its previously traced 1.4 m. The room
  is much larger than before because the extension is no longer a separate stairwell.
- The extension's walls move to this storey, from −600 to the underside of the main half landing
  (2091 mm), with the rear-hall window at its existing absolute position (sill 200 above the ground
  floor, 800 above the rear hall). The basement's extension walls stop at −600; the basement party
  wall is split into a core part and an extension part that stops at −600.
- The straight hall's four steps are a flight on the rear-hall storey, under the main stair's upper
  flight: from the lower hall (`x = 7950` in plan) up to the ground floor (`x = 7200`), 910 mm wide,
  4 risers of 150 mm.
- The basement stair is a `winder (3) → flight (4) → winder (3)` stair on the basement storey,
  pushed into the rear-hall landing's north-east corner beneath the main half landing. Its bottom
  winder, at the west end, turns from the basement into an eastward flight under the half landing;
  its top winder, at the extension's rear wall and the party wall, turns south onto the rear-hall
  floor. The plan is the owner's ten steps; the 3 + 4 + 3 split, the stair's ends and the 910 mm
  width are modelling choices until measured, and are recorded as such in the model.
- The ground slab is cut at the four-step flight's top edge and under the half landing's stairwell;
  it stays under the main stair's lower flight and the spine, which keep their bases.
- The ground-floor rear-hall room and the extension's ground-floor walls go; the ground slab is
  cut around the stair and the rear-hall void, in pieces because a slab outline has no hole.

## Risks / Trade-offs

- **A closing winder's solid starts below its base** → It is hidden under the stair and keeps the
  volume rule exact; a soffit remains out of scope.
- **Two storeys share −600** → The storey order (rear hall before street) decides the next level
  up; a test pins the order and the stair targets.
- **The Elmstead stair's split and width are provisional** → They are owner-given counts (4 and 10) with a chosen split; the model says so, and a measured tread depth can replace them without a
  schema change.
- **The ground slab opening is hand-shaped** → It cannot be checked automatically; the plan and 3D
  views are the check, as for every stairwell.
- **The rear-hall floor slab and the basement door** → The slab's underside is exactly the door
  head at −750; the revision must keep both, and the build's geometry check catches a clash if the
  slab is modelled where the door is.

## Migration Plan

Additive. Stairs of flights, landings and an opening winder produce the same output; a winder at the
top is new. `npm run schema` regenerates the JSON Schema if its text changes. Rollback is reverting
the change.
