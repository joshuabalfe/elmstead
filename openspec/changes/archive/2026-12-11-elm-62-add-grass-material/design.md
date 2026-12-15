# Design

## Context

See [proposal.md](proposal.md) for motivation. The material flows through four presentations today:

- `SlabSchema` allows `concrete | ground | paving`, defaulting to `concrete`.
- `STYLES` (`src/shared/ifc/styles.ts`) gives each presentation class a colour; the viewer's
  `styleOf` matches a mesh's colour to the nearest entry within 0.02 in linear RGB.
- The IFC writer maps a slab's material through `SLAB_STYLES` (`concrete → slab`, `ground → ground`,
  `paving → paving`).
- The plan fills a slab through `slabFill` (`src/shared/render/plan.ts`): cream (`C.room`) for
  concrete, the ground colour for ground and the paving colour for paving, in both the plan drawing
  and the viewer's plan-style floor overlay; plan style discards a slab's or ground's upward faces
  in the 3D view so the floor fill shows.

The derived ground cuts a hole over any slab whose top is below the ground level, whatever its
material (ELM-57), so the garden's sunken hole needs no change. The blueprint style keys a fill per
`STYLES` entry and numbers classes by the entry's index.

## Goals / Non-Goals

**Goals:**

- A `grass` slab material that is recognised, coloured and filled consistently in the plan, the IFC
  and every viewer style.
- The Elmstead rear garden switched from `ground` to `grass`.

**Non-Goals:**

- Modelling grass blades, texture, mowing stripes or terrain. The garden stays one flat slab; only
  its surface presentation changes.
- Any new geometry, check or ground-cut behaviour.

## Decisions

**A new enum value, not a new element type.** Grass is a surface on a slab: same outline, thickness
and placement. Only its presentation differs, which is exactly what `material` selects. A separate
small slab type would add geometry and storey content for no building meaning.

**`STYLES.grass` is a lawn green, appended at the end of the table.**
`rgb: [0.51, 0.65, 0.35]` (sRGB, `#82a659`). In linear RGB its nearest neighbour is `stair` at
distance ≈ 0.17, then `slab` at ≈ 0.20 and `paving` at ≈ 0.25: far above the 0.02 match tolerance,
so `styleOf` cannot mistake grass for a wall, a stair, a concrete slab or ground. It is appended
rather than inserted beside `slab`/`ground` because the blueprint style numbers material classes by
table index; appending leaves every existing class number unchanged.

**`C.grass` is a light lawn green for the plan: `#a8c68c`.** The plan keeps its own palette (as
`C.ground` `#666666` differs from `STYLES.ground`): a drawing wants a light fill, while the IFC
colour reads as a surface in 3D. It differs from `C.room` by at least 30 per channel and from
`C.paper` and `C.wall` by far more, so the plan-versus-3D classifier treats it as _other_ and skips
those pixels, like ground, paving and stair pixels. It is also well clear of the stair green
(`C.stair` `#5c8a55`) so lawn and stair reads differ in a drawing. Rejected: reusing `C.room`
(grass would read as interior floor) and reusing `C.ground` (the lawn would stay dark grey, the
problem this change solves).

**The plan's slab fill is chosen in one helper.** `slabFill(material)` already maps material to fill
for both `renderPlan` and `renderFloor`; it gains the grass case, so the plan and the viewer's floor
overlay cannot disagree.

**A material-to-style map in the IFC writer.** `SLAB_STYLES` is a `Record` over the schema enum, so
adding `grass` to the enum forces the writer to say which style it carries: `grass → grass`.

**Plan style discards grass tops.** Add `grass` to `PLAN_TOPS` with the same `topsPatch(2)` as
`slab`, `ground` and `paving`, so the viewer's 3D top face does not cover the plan-style floor fill,
which is where the grass colour is drawn.

**Blueprint gives grass the floor-slab fill.** `FILLS` gains
`grass: { colour: 0x2f6bb5, hatch: "slab" }`, the same class as concrete, ground and paving; the
`Record<MaterialKind | "other", Fill>` type makes the compiler demand the entry.

**A grass slab is not `ground` for the derived-ground rule.** `groundFootprint` treats a
`ground`-material slab at or above the ground level as the ground (no hole), but any other slab as
something to cut around. A grass slab is presentation-only and is not the terrain: the garden's top
is below the ground level, so its hole is cut by the below-ground clause as before. At or above the
ground level a grass slab would cut a hole so the grass shows rather than being covered by the
derived ground, which is the right presentation for a modelled lawn.

**The model changes in one line.** `models/elmstead/garden.ts` sets `material: "grass"` and its
comment says the slab is a modelled lawn rather than generic external ground. The storey, level,
outline, thickness and ground cut are unchanged.

## Risks / Trade-offs

- **Grass is one flat colour with no texture** → acceptable for a material change; a grass texture or
  mowing pattern would be a separate presentation change.
- **The plan fill and the IFC colour differ in tone** → deliberate and consistent with ground and
  paving; each presentation has its own palette.
- **Existing rendered output changes** (Elmstead garden plan and 3D) → regenerate with `npm run all`
  and put before/after pictures in the PR.
- **A grass slab at or above the ground level is cut out of the ground** → deliberate, as above; the
  garden is sunken, so its existing hole is unchanged.

## Migration Plan

No migration: `material` is optional, omitting it keeps `concrete`, and existing files validate
unchanged. Roll back by removing the enum value and the table entries.
