# Design

## Context

See proposal.md for why. A wall is a straight prism, `start`→`end` with a `thickness` and a
`justification` that says which side of the line the body is on; `faceOffsets` gives its two faces as
signed offsets to the left of the line. Doors and windows are in the storey's `openings` collection,
hosted by `wallId` and placed by `offsetAlongWall`, `width`, `sillHeight` and `height`. The IFC writer
turns each into an `IfcOpeningElement` that voids the wall and an `IfcDoor` or `IfcWindow` that fills
it. Collections are registered once in `STOREY_KINDS` (`src/shared/schema/kinds.ts`), which drives
id checks, revisions (`replace`, `addTo`, `remove`) and the diff.

Elmstead's ground floor today: `wall-end` is `endT` (250 mm) and `wall-breast-living` and
`wall-breast-bedroom` are 350 mm walls on its inner face. The living room's owner-measured 0.7 m
alcoves are the stretches of thin wall either side of `wall-breast-living`. The constraints
`alcove-front` and `alcove-rear` measure them from the room's corners to the ends of
`wall-breast-living`.

## Goals / Non-Goals

**Goals:**

- Say a pocket in a wall once, so the wall is one wall at its real thickness in IFC, plan and 3D.
- Keep every owner measurement exactly where it is: no constraint is changed or loosened.
- Reuse what openings already have (host, fit, offsets, diff, revisions) without making a pocket an
  opening.

**Non-Goals:**

- A general boolean or void system. Recesses are rectangular, vertical and cut into one face.
- Changing any constraint.

## Decisions

**A separate `recesses` collection, not an `Opening` kind or a field on `Wall`.**

- An `Opening` kind of `"recess"` is the least new machinery, but `isWallOpening` is "not a roof
  window", so every consumer that handles door and window (components, glazing, frames, swing,
  fills, plan symbols, round-trip volumes) would treat a recess as one. About seventeen places
  test an opening's `kind`; widening the union risks a recess being drawn as a door.
- A `recesses` array inside `Wall` keeps the pocket with its wall, but a recess would have no id of
  its own: no stable GlobalId, no diff entry, and an index in place of a
  name when a check fails.
- A collection of its own, hosted by `wallId`, gets ids, checks, IFC identity and the diff
  from the registry, and reuses the opening's field names, so an author already knows them.

**`face` is `"left"` or `"right"`, looking from the wall's start to its end.** The same convention as
a door's swing `side`, a window's `reveal.face` and `faceOffsets`. A face name in compass terms
(`"north"`) is what `face()` takes, but a recess belongs to the wall, which can run at any angle, so
the wall's own left and right are the unambiguous choice. The `recess()` helper takes a compass side, as
`face()` does, and works out left or right for the author. Like `face()`, it throws for a diagonal wall
and for a face the wall does not have. One shared function (`compassSide`) makes that decision for the
helper and the constraint resolver.

**Depth is strictly less than the thickness; a hole through a wall is an opening.** This keeps two
kinds of void with different meanings (blind and through) apart, and means a wall always has a body
left behind a recess, so an IFC wall with a recess never has a hole it did not declare.

**A recess and an opening on one wall must not overlap, along the wall and in height.** A window set in an alcove is real, but it
needs a defined meaning (does the window fill the recess's back, or the wall through it?). It is out
of scope, and the check makes the gap explicit so it can be added later without a silent change.

**IFC: `IfcOpeningElement` with `IfcOpeningElementTypeEnum.RECESS`, voiding the wall, no filling.**
IFC4 has this type for exactly this. The body is a box in wall coordinates: along the wall from
`offsetAlongWall` for `width`, across from the host face inward by `depth`, and `OPENING_CLEARANCE`
beyond the face so the cut is clean, up from `sillHeight` for `height`. The `Tag` is the recess's id,
as a doorway's opening does, so the id is in the IFC. web-ifc builds no mesh for an opening element
with no filling (checked: a doorway's has none, so the round-trip and the viewer never see it), so
the viewer cannot pick or colour a recess. That is why the diff marks the host wall changed when a
recess is: the wall is what the viewer can paint.

**Round-trip: expected wall volume is the wall's less the sum of `width × depth × height`.** The
opening's clearance is outside the wall, so it does not alter the volume.

**Plan: a recess the cut plane crosses notches the wall's drawn fill; one it misses is dashed.** The
plan draws a wall as filled pieces between the gaps its cut openings leave (`wallPieces`), and an
opening is cut only if it spans the plan's cut height (`isCut`), otherwise it is a dashed outline
(`drawUncut`). A recess follows the same split, so a floor-to-ceiling alcove is a notch and a recess
above or below the cut (a niche over a shelf) is a dashed outline. A notched piece is a concave
polygon: the wall's far face and the step down each recess, walked in order along the wall. Recesses
on the same face do not overlap (checked), so the pieces do not cross. A recess on the other face
steps the other edge.

**Elmstead's numbers.** Defined once in `shared.ts`, so every storey agrees.

- `endT`, the end wall's thickness on every storey, is `frontT` (450 mm), so "the same as the front
  wall" is a name, not a copy. The outer face stays on the building's edge (`justification` is still
  `left`), so only the inner face (`endIn`) moves, from 250 to 450 mm. The front and rear walls' runs
  end at that face, so they follow.
- Two faces on the end wall's inside are fixed by the owner's room sizes, which are measured from them,
  so they do not move: a breast's front face is `breastFaceY` (600 mm) in from the outside, and an
  alcove's back is `alcoveBackY` (250 mm) in.
- A breast's thickness is `breastProjection` = `breastFaceY − endT` = 150 mm: what stands proud of the
  new face. Breasts keep their ids and plan extent on every storey (basement, ground, first), so the room
  outlines, which derive from `face(breast…)`, do not move, and `alcove-front` and `alcove-rear` keep
  measuring what they did. Nothing in `constraints.ts` changes.
- An alcove is a recess `alcoveDepth` = `endT − alcoveBackY` = 200 mm deep. The living room's two are
  from the front wall to the breast and from the breast to the living/bedroom partition; the dining room
  above has the same two at the same x. Widths and positions come from the breast walls' ends
  (`livingBreast`), so the 0.7 m derives from the owner's number once.
- The bedrooms have no alcoves: their breasts run their whole width on the ground floor and basement. On
  the first floor the bedroom's breast covers only part of it, so the rest of its end-wall face moves in
  200 mm (the room is 3365 mm deep there, not 3565). The attic's rooms derive from the first floor's inner
  face and move the same way.

## Risks / Trade-offs

- [A recess's fit rules duplicate an opening's] → share the fit helper the opening check uses
  (offsets in range, top edge via `wallTopMin`) and test both through it.
- [Elmstead's tests pin walls and thicknesses] → update the expectations deliberately and say why in
  the commit, as the edit skill asks; the plan-versus-3D comparison must still pass.
- [The 200 mm recess depth is derived, not measured] → the owner gave the alcove widths, not their
  depth: it is where the thin wall's face was, which the earlier model traced. Say so in a comment, and
  do not add a constraint for it until the owner measures it.
- [Upper storeys' end walls are 250 mm over a 450 mm wall below] → the outer faces stay flush and only
  the inner faces step, a normal masonry step. The slabs are drawn from the footprint and not from
  wall faces, so they do not move; confirm by rendering the first floor and a 3D view.
- [Plan outline of a wall with a recess is hand-built geometry] → test that the drawn wall loses exactly
  the recess's plan area against the same wall without it, including a recess flush with a stretch's
  edge, two in one stretch, and a stretch beside a splayed reveal.

## Migration Plan

Additive: `recesses` is optional and a model without it is byte-identical in JSON and IFC. No
`SCHEMA_VERSION` change. Rolling back is removing the field and the Elmstead ground-floor change.
