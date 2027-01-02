# Proposal

## Why

Elmstead's terrace is drawn as Elmstead plus Nos 2 to 5 of Picton Road, grey context beside it. No 5 ends in a
bare party wall, so the picture reads as a terrace of exactly five houses. The terrace actually carries on past
No 5. The viewer should say so, with a placeholder for the next house that fades to nothing instead of a hard
stop.

## What Changes

- A context reference MAY carry a `fade`: two plan points in the referencing model's plan. The referenced model
  is drawn at the usual context opacity at the first point, and its opacity falls smoothly to nothing at the
  second. Nothing is drawn beyond it.
- The viewer applies the fade to the item's own opacity in every style and in snapshots, so a fading house
  dissolves along the terrace rather than being cut off.
- A context model with a `fade` leaves the referencing model's ground whole and casts a fading sun shadow:
  the shadow thins with the caster and the ground along the fade line and is gone before the model's last
  trace, so neither a hole nor a full-strength shadow stands where the house has faded out. A shadow falling
  on a fading house keeps about the weight it has on a solid context model as the house fades, and goes out
  with it.
- A new context model, `06-next-house`: a plain massing of the next house along (the house's outline, eaves and
  ridge, with no openings, extension or dormers), placed one frontage past No 5 and faded over that whole
  frontage, `houseDepth` (about 7.4 m).
- The pavement along the front of the terrace carries on along that frontage and fades over the same span.
- The street behind, Culver Park, carries on the same way: a sixth house, `06-culver-park`, behind the placeholder No 6, and its
  pavement along the same frontage, fading over the same span.
- The plan drawing is not changed: it draws context only 2 m beyond the building (the context band), which
  never reaches No 6.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `context-models`: a reference may fade; a fading reference leaves the ground whole.
- `ifc-viewer`: how a fading context model is drawn (opacity falls along the fade line in every style, and
  it casts a sun shadow that fades with it).

## Impact

- `src/shared/schema/schema.ts` (the `ContextModel` shape), `src/backend/model/helpers.ts` (`contextModel`
  takes a `fade`), `schema/building.schema.json` (regenerated with `npm run schema`).
- `src/shared/geometry/` (the ground hole skips a fading reference), `src/frontend/scene/context-models.ts` and
  `scene/style.ts` (the fade as a shader patch beside the context shadow patch).
- `models/elmstead/index.ts` (one more reference), `models/elmstead/context/06-next-house/` (new),
  `models/elmstead/context/pavement/` (carries on and fades).
- `docs/modelling.md` and `docs/rendering.md`.
- Nothing about the building, its IFC (beyond the ground it already has), its checks, constraints, diff or
  revisions changes. A model with no `fade` validates, builds and renders exactly as before.
