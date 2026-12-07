# Design

## Context

See `proposal.md` for why. The current state that shapes the approach:

- A wall window is a `Window` in a storey's `openings`. The writer turns it into an
  `IfcOpeningElement` that voids the wall plus an `IfcWindow` that fills it; the window's `Body` is
  glass panes, frame pieces and glazing bars.
- The interactive viewer and the 3D snapshots render the IFC, not the model, so a sill written into
  the IFC needs no second geometry path.
- IFC has no sill entity. The standard flag is the boolean `HasSillExternal` in
  `Pset_WindowCommon`; the board itself is ordinary geometry.
- In the window's own frame the wall's faces are at ±`thickness / 2`: the window placement is moved
  to the wall's mid-thickness, and wall-local +Y is the wall's left.
- `isInternalDoor` already infers inside/outside by probing 100 mm beyond each wall face for a
  room. The sill side can use the same rule.
- Plans are drawn from the model, not the IFC, so this change leaves them alone.

## Goals / Non-Goals

**Goals:**

- Give every wall window and dormer window an external sill board by default, suppressible per
  window with `externalSill: false`.
- Put the board in the `IfcWindow` `Body`, write `Pset_WindowCommon.HasSillExternal`, and give the
  board a `sill` display colour the viewer recognises.
- Make the round-trip, IFC validation and tests account for the board.

**Non-Goals:**

- Internal sill boards, horns, mouldings, a sloped or dripped top, or per-component sill designs.
- Changing the plan drawings.
- Roof windows: they have no sill and get no property set.
- A separate first-class sill element with its own model id, or an explicit `side` field.

## Decisions

### D1: The field lives on the opening

`externalSill?: boolean` goes on `Window` and on `DormerWindow`, not on `WindowComponent`.
Omitted means true; `false` suppresses. The user asked for per-window configuration with a default,
and a component-level design would force every window of a design to share the choice. A
first-class element with its own id is unnecessary: the board is part of the window's construction,
exactly as its frame and glazing bars are.

### D2: One shared sill spec for the writer and the round-trip

A new `src/shared/geometry/sill.ts` exports:

```ts
export const SILL_PROUD = 60;
export const SILL_THICKNESS = 30;
export const SILL_EMBED = 20;
export const SILL_HORN = 50;

export function outsideFace(wall, opening, rooms): "left" | "right" | undefined;
export function wallSill(wall, window, rooms): Sill | undefined;
export function dormerSill(dormer): Sill;
```

`Sill` carries the side, the width at the outside face, the Y centre and depth in the window's
frame, and the board's volume. The writer and the round-trip's expected volumes both call these
functions, so the drawn board and the expected volume cannot drift.

- `outsideFace` probes 100 mm beyond each face. A room on one side means the other side is outside;
  no room on either side falls back to the wall's right face (the outside convention of
  `rectWalls`); rooms on both sides mean no outside face.
- `wallSill` returns `undefined` when `externalSill === false` or `outsideFace` is undefined. Its
  width is the opening's extent at the outside face from `openingExtent`, plus `SILL_HORN` each side,
  so a reveal that splays to that face widens the board with it.
- `dormerSill` returns a board unless `externalSill === false`; the dormer's front wall is always
  outside.

### D3: The board is one more solid in the `IfcWindow` body

The alternative, a separate `IfcPlate` aggregated under the window, is more semantically separate
but adds an entity, a placement and an aggregation for no visible gain. The board belongs with the
window's frame and bars. Consequences: the window's `OverallHeight` stays the opening height (IFC
allows a body below or beyond the opening, as a casing is), and Diff mode highlights the board with
the window, translucent, as it does the glazing.

Geometry in each frame:

- **Wall window:** the board's plan rectangle is `width` × `SILL_EMBED + SILL_PROUD`, centred on the
  opening and at `centreY = side === "left" ? t/2 + 10 : -t/2 - 10` in the window frame, extruded
  up `SILL_THICKNESS` from Z = `-(SILL_THICKNESS + SILL_DROP)`. Its top is `SILL_DROP` (1 mm) below the
  opening's bottom, so it does not share a plane with the wall's own sill face (they would z-fight).
- **Dormer window:** the front-wall frame (`dormerFrontWall` in `src/shared/geometry/dormer.ts`, the
  frame `dormerPiece` writes in) has X across, Y up and Z through the wall. Its Z = 0 is the front
  wall's outer face, because the profile's +Z is inward, up the slope, so the wall spans
  Z = 0 to `wallThickness` and outward is negative. The board's elevation rectangle is `width` ×
  `SILL_THICKNESS` with its top `SILL_DROP` below Y = 0 (the window's `sillHeight`), extruded along Z by
  `SILL_EMBED + SILL_PROUD` from Z = `-SILL_PROUD`, so it ends 20 mm inside the wall. A dormer
  window with a `sillHeight` under 30 mm puts the board's underside below the front wall's base,
  where the attic floor and the roof hide it; this is accepted like the wall case.
- The board is below the opening and outside the wall face, so it does not overlap the panes, frame
  or bars.
- A window with `sillHeight: 0` gets a board whose underside is 30 mm below the floor; the floor
  hides it. This is accepted for the first cut.

### D4: `HasSillExternal` is explicit for every wall and dormer window

The writer builds at most two `IfcPropertySet`s named `Pset_WindowCommon`, one per value, each with
one `IfcPropertySingleValue`, `HasSillExternal`, whose nominal value is an `IfcBoolean`. One
`IfcRelDefinesByProperties` per set links it to every wall and dormer window with that value, as
IFC allows (many objects to one set). A set is written only when a window uses it. The GlobalIds
derive from the value (`Pset_WindowCommon#HasSillExternal#true` and `#false`, and the matching
`#properties` relationships), so they are the same on every export. The value is TRUE exactly when
a board is written, so an internal window (rooms on both sides) and a suppressed window both carry
FALSE. Roof windows carry no property set.

Sharing keeps the entity count small: a per-window set would add three entities for every window.

Writing FALSE rather than omitting the property set is deliberate: other tools can tell that the
window was considered and has no external sill. Neither the old nor the new writer otherwise emits
property sets, so this is the first one; it has no effect on the other elements.

### D5: A new `sill` colour, not a reused one

`STYLES.sill = { rgb: [0.96, 0.96, 0.95], transparency: 0 }`: white, to match the window frames
(`frame` is `[0.98, 0.98, 0.97]`), and more than 0.06 from it in linear RGB, over the 0.02 `styleOf`
needs to recognise it as itself. Reusing `frame` outright would make the two indistinguishable to
the viewer. `patchMaterial` paints a `sill` all charcoal in plan style (every face, unlit, like the
wall's tops), so the board and the wall's own sill face under the opening read as one black block
with no white edge. In IFC style it stays white. (White in plan style was tried and rejected: the
white board beside the charcoal sill face looked wrong, and a charcoal top with white edges looked
speckled and two-tone.)

The plan does not draw sills, so a charcoal board outside the wall would widen the 3D wall box in the
plan-versus-3D comparison. That comparison therefore publishes the model with `externalSill: false`; it compares
walls, rooms and openings, which sills do not change.

### D6: Round-trip, checks and viewer placement

- `openingVolumes` adds `wallSill(...)?.volume` to a wall window's expected volume and names the
  sill in `what`.
- `dormerVolume` adds `dormerSill(...)?.volume` unless suppressed.
- No new model check: the field is a boolean with no cross-element invariant, and the fallback side
  makes the writer total. An explicit `externalSill: true` on an internal window simply writes no
  board and FALSE.
- The board is part of the `IfcWindow`, so storey visibility and Diff follow the window with no
  viewer change. The plan overlay is unchanged.
- The shown bounds use wall centre lines, which already sit half a wall thickness inside the outer
  face, so the 60 mm projection should not crop. The 3D snapshots verify it; if the top view does
  crop, `shownPlanExtent` gains the sill projection.

## Risks / Trade-offs

- [The board is highlighted translucent with the glazing in Diff mode] → Intended: it is part of the
  window. If a solid board in Diff is wanted later, the separate `IfcPlate` option remains.
- [A floor-level window gets a board 30 mm below the floor] → Hidden by the floor and harmless; a
  rule to suppress below a threshold can follow if it becomes visible.
- [With no room modelled, the right face may not be the true outside] → It matches the `rectWalls`
  convention; an explicit side field can be added without changing this default.
- [The board's colour could drift near another style] → A test asserts the 0.02 distance, as for the
  other presentation colours.
- [Every existing model's IFC and 3D pictures change] → Expected from the default. Plan output is
  unchanged; volume expectations, IFC tests and viewer snapshots are updated.
- [A splayed reveal wider at the outside face] → The shared `wallSill` uses `openingExtent` at the
  outside face; a test covers the widened board.

## Migration

No data migration. The field is optional and existing models stay valid. Regenerate
`schema/building.schema.json` with `npm run schema`. `out/` is ignored, so no generated IFC or SVG
is committed; the plan SVG snapshot does not change because plans do not draw sills. The change is
reversible by ignoring the new field, though the IFC and 3D output would then keep the default.

## Open Questions

None. Horns, a sloped top and internal boards are deliberate follow-ups, not unknowns that change
this approach.
