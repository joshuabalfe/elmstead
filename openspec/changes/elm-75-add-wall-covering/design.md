# Design

## Context

See proposal.md for why. A wall is one `IfcWall` whose body is a rectangle (or, for a pitched wall,
its side profile) swept across the thickness, and each opening is an `IfcOpeningElement` that voids
that wall (`IfcRelVoidsElement`, one wall per opening). The viewer loads the IFC through That Open
Engine and recognises materials by the nearest entry of the `STYLES` colour table (`styleOfColour`),
so a colour outside the table is not recognised. Doors already carry a free presentation `colour`
(`wood` or `pvc`), but each maps to a fixed table entry; a covering's colour is arbitrary.

## Goals / Non-Goals

**Goals:**

- Say in the model that a wall's face has a finish, and write it as the IFC element for that.
- Show it in the measured style and the `ifc` style, and let the viewer switch it off.

**Non-Goals:**

- A layered wall build-up, coverings inside, on dormer walls or across several walls.
- A separate trim colour; window frames and the door keep their materials.

## Decisions

1. **`IfcCovering` CLADDING, not a layered wall or a viewer-only tint.** The covering is a real
   element other IFC tools show and list; a viewer tint is lost on export, and a layer set needs
   every wall rewritten. Cost: an extra solid per covered wall.
2. **The wall carries the covering** (`wall.covering`), not a separate element type. A covering has
   no life apart from its wall (same face, length and height), so a field says it with less schema
   than a new element and cannot disagree with the wall.
3. **`face` is `left | right` from start towards end.** Doors' `swingSide` and recesses already use
   it, so the same reading applies; `rectWalls` supplies the outward side so authors do not have to.
4. **Cut the covering's outline, do not void it.** An `IfcOpeningElement` voids one element only,
   so the covering's profile has the openings' footprints as inner curves
   (`IfcArbitraryProfileDefWithVoids`), taken from the same opening geometry the wall uses, in a
   new function beside `wall.ts`. The alternative, a second opening element per covering, doubles
   the openings in the file and in other tools' counts.
5. **The covering lies outside the face**, so the wall's own volume and its other quantities do not
   change, at the cost of the building being 15 mm larger on a covered side. A covering that
   eats into the wall (a render coat) would change the openings' reveal depth instead.
6. **The viewer recognises a covering by its IFC type, and shades it from the colour given.** The
   colour is free, so `styleOfColour` cannot find it. The fragments model reports each item's
   category; the viewer marks `IfcCovering` meshes, skipping the colour table. Task 4.1 confirms
   this works before anything depends on it. If it does not, the fallback is a reserved marker
   colour in `STYLES` plus the true colour in a property set, which the writer also emits.
7. **The measured style washes the covering's colour as a pale tint**, as it does the stone, not
   the saturated colour from the IFC: the colour is pushed toward the paper by the same amount as
   the wall fill, so a green house stays in the drawing's palette. `exterior=0` removes the
   covering meshes, which also shows the wall's own tint underneath.

## Risks / Trade-offs

- A covering is coplanar with nothing but touches the wall: depth precision at a distance could
  make the faces fight → the covering sits on the face with no gap but the wall's own face is
  hidden by the covering; check at close and far camera distances (task 4.4).
- The covering's solid is another occluder for the sun and shadows → treat it as part of its wall:
  casts as the wall does, not as external ground (task 4.3).
- The measured pen draws lines for each solid, so the covering's edges would double the wall's
  → draw only the covering's silhouette and openings, and let the wall's creases through where
  they coincide (task 4.2); judge on a close-up.
- Elmstead's colour is read from a photo → confirm with the owner and keep it one constant.
- Wall tops and ends: the covering stops at the wall's top and ends, so a pitched wall's profile
  is used for the outline → the top edge follows `wallSideProfile`.

## Migration Plan

Additive. Models with no `covering` produce the same IFC; the JSON Schema gains one optional
field. Rolling back is removing the field and the writer branch.
