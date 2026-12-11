# Design

## Context

See [proposal.md](proposal.md) for motivation. The material flows through five presentations today:

- `SlabSchema` allows `concrete | ground | paving | grass`, defaulting to `concrete`.
- `STYLES` (`src/shared/ifc/styles.ts`) gives each presentation class a colour; the viewer's
  `styleOf` matches a mesh's colour to the nearest entry within 0.02 in linear RGB.
- The IFC writer maps a slab's material through `SLAB_STYLES` (`concrete → slab`, `ground → ground`,
  `paving → paving`, `grass → grass`).
- The plan fills a slab through `slabFill` (`src/shared/render/plan.ts`): cream (`C.room`) for
  concrete, and the ground, paving or grass colour for the external surfaces, in both the plan
  drawing and the viewer's plan-style floor overlay; plan style discards a slab's upward faces in
  the 3D view so the floor fill shows.
- The blueprint style keys a fill per `STYLES` entry and numbers classes by the entry's index; the
  sun treats the external ground (terrain, ground and grass slabs) as a receiver, not a caster.

The derived ground cuts a hole over any slab whose top is below the ground level, whatever its
material (ELM-57); a soil slab needs no special case.

## Goals / Non-Goals

**Goals:**

- A `soil` slab material that is recognised, coloured and filled consistently in the plan, the IFC
  and every viewer style.
- The same shadow behaviour as a grass slab: a soil surface receives sunlight but casts none.

**Non-Goals:**

- Modelling the garden border itself. No Elmstead surface uses soil in this change; the border and
  its owner's dimensions are a later change.
- Texture, depth or plants on the soil. The slab stays one flat surface; only its presentation
  changes.
- Any new geometry, check or ground-cut behaviour.

## Decisions

**A new enum value, not a new element type.** Soil is a surface on a slab: same outline, thickness
and placement. Only its presentation differs, which is exactly what `material` selects. A separate
slab type would add geometry and storey content for no building meaning.

**`STYLES.soil` is an earth brown, appended at the end of the table.**
`rgb: [0.48, 0.38, 0.29]` (sRGB, `#7a604a`). In linear RGB its nearest neighbour is `doorPanel` at
distance ≈ 0.057, then `ground` at ≈ 0.091 and `structure` at ≈ 0.110: far above the 0.02 match
tolerance, so `styleOf` cannot mistake soil for a wall, a door, a concrete slab or the ground. It is
appended rather than inserted beside `paving`/`grass` because the blueprint style numbers material
classes by table index; appending leaves every existing class number unchanged.

**`C.soil` is a light earth brown for the plan: `#b59d85`.** The plan keeps its own palette (as
`C.ground` `#666666` differs from `STYLES.ground`): a drawing wants a light fill, while the IFC
colour reads as a surface in 3D. It is clear of `C.room`, `C.paper` and `C.wall` by far more than
the comparison's 5-per-channel tolerance, so the plan-versus-3D classifier treats it as _other_ and
skips those pixels, like ground, paving and grass pixels. Rejected: reusing `C.room` (soil would
read as interior floor) and reusing `C.ground` (the border would stay dark grey, the problem this
change solves).

**The plan's slab fill is chosen in one helper.** `slabFill(material)` already maps material to fill
for both `renderPlan` and `renderFloor`; it gains the soil case, so the plan and the viewer's floor
overlay cannot disagree.

**A material-to-style map in the IFC writer.** `SLAB_STYLES` is a `Record` over the schema enum, so
adding `soil` to the enum forces the writer to say which style it carries: `soil → soil`.

**Plan style discards soil tops.** Add `soil` to `PLAN_TOPS` with the same `topsPatch(2)` as
`slab`, `ground`, `paving` and `grass`, so the viewer's 3D top face does not cover the plan-style
floor fill, which is where the soil colour is drawn.

**Blueprint gives soil the floor-slab fill.** `FILLS` gains
`soil: { colour: 0x2f6bb5, hatch: "slab" }`, the same class as concrete, ground, paving and grass;
the `Record<MaterialKind | "other", Fill>` type makes the compiler demand the entry.

**The sun treats soil as external ground.** `mark` sets `castShadow` false for `ground`, `grass`,
`terrain` and now `soil`, while all of them receive shadows. A soil border lies on the ground like
a lawn, so it should not throw the shadow of a raised slab; paving stays a caster, as before.

**A soil slab is not `ground` for the derived-ground rule.** `groundFootprint` treats a
`ground`-material slab at or above the ground level as the ground (no hole), but any other slab as
something to cut around. A soil slab is presentation-only and is not the terrain: below the ground
level it is cut out with the rest; at or above it, it cuts a hole so the soil shows rather than
being covered by the derived ground.

## Risks / Trade-offs

- **Soil is one flat colour with no texture** → acceptable for a material change; a soil texture or
  border planting would be a separate presentation change.
- **The plan fill and the IFC colour differ in tone** → deliberate and consistent with ground,
  paving and grass; each presentation has its own palette.
- **No committed output changes** (no model uses soil yet) → the style is shown in the PR with a
  temporary scratch render, reverted before the commit.
- **A soil slab at or above the ground level is cut out of the ground** → deliberate, as above.

## Migration Plan

No migration: `material` is optional, omitting it keeps `concrete`, and existing files validate
unchanged. Roll back by removing the enum value and the table entries.
