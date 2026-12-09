# Design

## Context

See [proposal.md](proposal.md) for motivation. The material flows through four presentations today:

- `SlabSchema` allows `concrete | ground`, defaulting to `concrete`.
- `STYLES` (`src/shared/ifc/styles.ts`) gives each presentation class a colour; the viewer's
  `styleOf` matches a mesh's colour to the nearest entry within 0.02 in linear RGB.
- The IFC writer styles a slab `ground` when its material is ground and `slab` otherwise.
- The plan fills a ground slab with `C.ground` and every other slab with the room cream (`C.room`),
  in both the plan drawing and the viewer's floor overlay; plan style discards a `slab` or `ground`
  entry's upward faces in the 3D view so that floor fill shows.

The derived ground already cuts a hole over any slab whose top is below the ground level, whatever
its material (ELM-57), so the basement patio's hole needs no change. The blueprint style keys a fill
per `STYLES` entry and numbers classes by the entry's index.

## Goals / Non-Goals

**Goals:**

- A `paving` slab material that is recognised, coloured and filled consistently in the plan, the
  IFC and every viewer style.
- The Elmstead patio switched from `concrete` to `paving`.

**Non-Goals:**

- Modelling individual paving slabs, joints or a paving pattern. The patio stays one slab; only its
  surface presentation changes.
- Any new geometry, check or ground behaviour.

## Decisions

**A new enum value, not a new element type.** A paving surface is a slab: same outline, thickness
and placement. Only its presentation differs, which is exactly what `material` selects. Separate
small slabs would add geometry and storey content for no building meaning.

**`STYLES.paving` is a warm stone, appended at the end of the table.**
`rgb: [0.66, 0.63, 0.57]` (sRGB). In linear RGB its nearest neighbour is `slab` at distance ≈ 0.16,
then `furniture` at ≈ 0.20 and `door` at ≈ 0.31: far above the 0.02 match tolerance, so `styleOf`
cannot mistake paving for a wall, a concrete slab or ground. It is appended rather than inserted
beside `slab`/`ground` because the blueprint style numbers material classes by table index; appending
leaves every existing class number unchanged.

**`C.paving` is a light warm grey for the plan: `#d8d2c6`.** The plan keeps its own palette (as
`C.ground` `#666666` differs from `STYLES.ground`): a drawing wants a light fill, while the IFC
colour reads as a surface in 3D. It differs from `C.room` by at least 27 per channel and from
`C.paper` and `C.wall` by far more, so the plan-versus-3D classifier treats it as _other_ and skips
those pixels, like ground and stair pixels. Rejected: reusing `C.room` (paving would read as
interior floor) and reusing `C.ground` (the patio would read as external ground, not pavement).

**The plan's slab fill is chosen in one helper.** Both `renderFloor` and the plan's slab layer
currently repeat `material === "ground" ? C.ground : C.room`; replace both with one
`slabFill(material)` so the plan and the viewer's floor overlay cannot disagree.

**A material-to-style map in the IFC writer.** Replace the ground/else ternary with a lookup over the
schema enum (`concrete → slab`, `ground → ground`, `paving → paving`), defaulting an omitted material
to `concrete`. This keeps concrete's bytes unchanged, as the spec requires.

**Plan style discards paving tops.** Add `paving` to `PLAN_TOPS` with the same `topsPatch(2)` as
`slab` and `ground`, so the viewer's 3D top face does not cover the plan-style floor fill, which is
where the paving colour is drawn.

**Blueprint gives paving the floor-slab fill.** `FILLS` gains
`paving: { colour: 0x2f6bb5, hatch: "slab" }`, the same class as concrete and ground; the
`Record<MaterialKind | "other", Fill>` type makes the compiler demand the entry.

**The model changes in one line.** `models/elmstead/basement/patio.ts` sets `material: "paving"` and
loses its "concrete for now" note; the assumed 3.5 m note stays.

## Risks / Trade-offs

- **Paving is one flat colour with no joints** → acceptable for a material change; a paving pattern
  or joint lines would be a separate presentation change.
- **The plan fill and the IFC colour differ in tone** → deliberate and consistent with ground; each
  presentation has its own palette.
- **Existing rendered output changes** (Elmstead plan and 3D) → regenerate with `npm run all` and put
  before/after pictures in the PR.
- **A paving slab at or above the ground level is not cut out of the ground** → existing slab
  behaviour; the basement patio is below ground and keeps its hole.

## Migration Plan

No migration: `material` is optional, omitting it keeps `concrete`, and existing files validate
unchanged. Roll back by removing the enum value and the table entries.
