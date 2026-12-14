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
5. **The covering lies outside the wall's face**, against it and not inside it, so the wall's own
   volume and quantities do not change, at the cost of the building being 15 mm larger on a
   covered side. A covering cut into the wall (a render coat) would change the openings' reveal depth.
6. **The covering has its own Tag**, `<wallId>#covering`, as well as a GlobalId derived from the
   wall's. The round-trip check groups meshes by Tag, so a shared Tag would make the wall a
   compound and add the covering's volume to it. The round-trip also gains an expected volume for
   each covering (thickness times the face's area less the openings), so a covering that covers a
   window fails the check.
7. **The outline uses each opening's footprint on the covered face.** A splayed reveal
   (`revealSplay`) is wider on the splayed face than in the middle of the wall, so the cut follows
   the splay and not the nominal width.
8. **The viewer recognises a covering by the colours the model names, and shades it from the colour given.**
   The colour is free, so the table of presentation colours cannot find it, and an unrecognised colour
   would be treated by the rest of the viewer as no kind at all: the sun would skip it as not shell
   geometry, and the plan style would leave it in its own colour. Task 3.1's spike found that the
   viewer patches materials, which carry no item category. So `setModel` registers the covering colours
   from the model's JSON (`style-of.ts`), `styleOfColour` returns `covering` for them ahead of the table,
   and the sun, each style and the `exterior` switch read that kind. Each style has an explicit rule:
   `ifc` shows the colour, `measured` tints, and `plan`, `blueprint` and `sketch` hide coverings, so they
   draw the wall as they do now. Item-level uses of the Tag (storey sweeps, Diff, fly-to, hover) read it
   through `ownerOfTag`, so a covering is its wall for them. A covering colour that matched another
   material's would be taken for a covering: Elmstead's is 0.09 from the nearest table colour, against a
   tolerance of 0.02. Recognising by IFC category would need the viewer to patch per item, which it does not.
9. **The measured style washes the covering's colour as a pale tint**, as it does the stone, not
   the saturated colour from the IFC: the colour is pushed toward the paper by the same amount as
   the wall fill, so a green house stays in the drawing's palette. `exterior=0` removes the
   covering meshes, which also shows the wall's own tint underneath.

## Risks / Trade-offs

- The covering's inner face and the wall's covered face are coincident, so at a distance the depth
  buffer could make them fight → the wall's covered face is hidden, or the covering stands off by
  a hair; check at near and far camera distances (task 4.4).
- The sun reads kinds from colour, and a covering has none → it is a shell mesh that casts and
  receives as its wall does, taken from the type mark in decision 6 (task 4.3).
- The measured pen draws lines for each solid, so the covering's edges would double the wall's
  → draw only the covering's silhouette and openings, and let the wall's creases through where
  they coincide (task 4.2); judge on a close-up.
- Elmstead has about 45 wall definitions over nine storeys, a bay, a rear extension and pitched
  gables, and many are `justification: "left"` or `"centre"` → the walls and each one's outward
  face are listed and checked by the owner before the colour is applied (task 5.1).
- Elmstead's colour is read from a photo → confirm with the owner and keep it one constant.
- A dormer's walls are separate `IfcWall`s and carry no covering → a test puts a covered wall
  beside a dormer, to show the covering code leaves it alone.
- Wall tops and ends: the covering stops at the wall's top and ends, so a pitched wall's profile
  is used for the outline → the top edge follows `wallSideProfile`.

## Migration Plan

Additive. Models with no `covering` produce the same IFC; the JSON Schema gains one optional
field. Rolling back is removing the field and the writer branch.
