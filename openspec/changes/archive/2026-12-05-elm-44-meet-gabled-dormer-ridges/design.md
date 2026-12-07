# Design

## Context

A dormer part is a `PrismSolid`: a closed profile in a local plane, extruded along the profile's
normal. The writer turns each prism into an `IfcLocalPlacement` and an `IfcExtrudedAreaSolid`. A
gabled dormer roof was one gable cross-section, extruded up the slope as far as the opening's back.
So its back was a single vertical cut, and only its eaves met the host roof. A roof that ends in a
valley has an oblique back edge, which a straight extrusion of the gable section cannot have.

## Goals / Non-Goals

**Goals:**

- A gabled dormer roof whose ridge runs into the host roof, with a valley on each side, and nothing
  left open above the host roof.
- Keep one extrusion path for dormers, beams and trusses, and keep shed dormers, beams and trusses
  writing exactly as before.
- Keep the roof's eaves plumb, as they were.

**Non-Goals:**

- Cutting the host roof along the valleys. The host keeps its rectangular opening.
- Hipped or other dormer roof shapes.
- A real clash check between the dormer roof and the host slab.

## Decisions

- **Two sides, each extruded straight up.** Each side's profile is its plan trapezoid laid on its
  own slope: from the front face back to where its top surface meets the host's, at the eave and at
  the ridge. It is extruded vertically by `roofThickness / cos(pitch)`, so the eaves and the ridge
  seam stay plumb, and the two sides share their ridge edge with no gap or overlap.
  - Extruding along the slope's normal would square-cut the eaves and leave a notch at the ridge.
  - Clipping one solid with half-spaces (`IfcBooleanClippingResult`) would add a second solid kind
    to the writer and the round-trip.
  - The vertical extrusion needs only an optional oblique `direction` on `PrismSolid`. IFC allows
    one on `IfcExtrudedAreaSolid`.
- **Meet the host along the top surfaces.** Each side runs back until its top surface meets the
  host's, so the valleys close cleanly. Behind the cheeks, its underside dips up to its own vertical
  thickness into the host slab. That stays inside the host's thickness, so it can't be seen from
  either side.
- **One `IfcSlab`, two solids.** The dormer keeps one roof element, with the same id, name and
  GlobalId, so the viewer's roof handling, Diff and the round-trip's volume per Tag are unchanged.
  The slab sits at the storey origin, and each solid carries its own position. A shed roof keeps
  its single prism at its own frame.
- **Volume.** Each side's volume is its plan area times its vertical thickness. That is the same
  form as the old roof's, so the round-trip compares like with like.
- **Checks use the footprint.** A gabled dormer's ridge must meet the host roof inside the plane's
  top surface. The overlap check uses the dormer's footprint: its opening, run on up the slope as
  far as the ridge meets the host roof. The footprint is a rectangle that bounds the valleys, which
  is simple and errs towards reporting an overlap.

## Risks / Trade-offs

- [The roof underside overlaps the host slab behind the cheeks] → Hidden in the views. A
  clash-detection tool would report it; noted here and in the geometry's comment.
- [The footprint rectangle is larger than the roof either side of the ridge] → A roof window just
  beside a valley is reported as an overlap. Acceptable until a model needs one there.
- [Models whose gable ridge passed the host's ridge now fail the checks] → Intended. Elmstead's
  dormers were lowered by 100 mm in the same change.
