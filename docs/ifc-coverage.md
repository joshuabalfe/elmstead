# IFC coverage

What the [IFC output](ifc.md) leaves out. It is a gap list for choosing the next change, not a
promise to build any of it. [Things the schema does not have yet](modelling.md#things-the-schema-does-not-have-yet)
lists what a model can't say; this page lists what IFC4 can say that we don't write.

It comes from reading the schema, `src/backend/ifc/writer.ts` and these docs, not from a line-by-line
diff against IFC4, which has about 800 entities. Where a row is inferred rather than checked, it
says so. Anything proposed or in flight is an OpenSpec change under `openspec/changes/` or an open
pull request titled `ELM-<N>: `; look there before starting on a row.

## What is covered

The spatial tree (`IfcProject`, `IfcSite`, `IfcBuilding`, `IfcBuildingStorey`), `IfcWall`,
`IfcSlab`, `IfcDoor`, `IfcWindow` with `IfcOpeningElement` (in walls, and `SKYLIGHT` in roof
planes), `IfcStair` with its flights and landings, `IfcRailing`, `IfcBeam`, `IfcElementAssembly`
(`TRUSS`) with its `IfcMember` chords and collar, `IfcRoof` with `IfcSlab` `ROOF` planes,
`IfcPipeSegment` (`GUTTER` and `RIGIDSEGMENT`), `IfcChimney`, `IfcSpace`, `IfcFurniture` and `IfcSanitaryTerminal`. Doors, windows and furnishings have
`IfcXxxType`s. GlobalIds are deterministic, and `TrueNorth` is written from the site's
`northAngle`. The building's `ElevationOfTerrain` and each storey's `AboveGround` are written
from its `groundLevel`, with a derived flat ground (`IfcGeographicElement` `TERRAIN`) in the site
([Ground level](ifc.md#ground-level)). See [Element mapping](ifc.md#element-mapping).

## The data layer

An element is geometry and a name. None of the data IFC tools use to understand a building is
written. Most of this needs little or no schema change.

| Missing                                                                            | Why it matters                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Property sets (`Pset_WallCommon`, `Pset_DoorCommon`, `Pset_SpaceCommon` and so on) | Only `AboveGround`, in `Pset_BuildingStoreyCommon`, is written. No `IsExternal`, `LoadBearing`, `FireRating` or `FireExit`. Wall types (external or internal) are already listed as missing from the schema |
| Materials and layers (`IfcMaterial`, `IfcMaterialLayerSetUsage`)                   | Colour is the only material, and it has no building meaning ([Colours](ifc.md#colours)). A wall is one solid                                                                                                |
| Quantities (`IfcElementQuantity`, `Qto_*BaseQuantities`)                           | No schema change needed: the round-trip check already computes wall, slab and furnishing volumes ([Verification](ifc.md#1-geometry-round-trip-web-ifc))                                                     |
| Wall, slab, stair, railing, beam and truss types                                   | Only doors, windows and furnishings have an `IfcXxxType`; `IfcBeam` and its members are written per instance                                                                                                |
| `IfcRelSpaceBoundary`                                                              | A room is not linked to the walls around it                                                                                                                                                                 |
| `IfcRelConnectsPathElements`                                                       | Wall joints are not recorded, so an IFC tool can't tell how walls meet                                                                                                                                      |
| Classification (`IfcClassification`: Uniclass, OmniClass)                          | Nothing is classified                                                                                                                                                                                       |
| Site location (`IfcSite` latitude and longitude, `IfcMapConversion`)               | The site has an orientation but no place on Earth                                                                                                                                                           |
| Phase or status (existing, new, demolished)                                        | [Revisions](modelling.md#revisions) are this idea, but the IFC doesn't say which elements a revision adds or removes. IfcOpenShell and Bonsai use a status property set                                     |
| Model constraints as `IfcConstraint` or `IfcObjective`                             | Constraints stay in the TypeScript model                                                                                                                                                                    |

## Building elements a model can't express

| Missing                                                                    | Notes                                                                                                                                                                                       |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `IfcCovering` (ceilings, floor finishes)                                   | Wall cladding is written ([Wall coverings](modelling.md#wall-coverings)) and door canopies as `ROOFING` ([Canopies](modelling.md#canopies)) and door surrounds as `MOLDING`                 |
| ([Surrounds](modelling.md#surrounds)); ceilings and floor finishes are not |
| `IfcColumn`                                                                | Beams and trusses are covered; columns, connections and structural analysis are not                                                                                                         |
| `IfcRamp`, `IfcCurtainWall`, `IfcFooting`, `IfcShadingDevice`              |                                                                                                                                                                                             |
| Curved walls, spiral stairs                                                | Listed as unsupported in [Modelling](modelling.md#things-the-schema-does-not-have-yet)                                                                                                      |
| Holes in slabs and rooms                                                   | Inferred, not tested: `PolygonSchema` is a single ring, so a stairwell or an atrium has to be drawn around, not cut. The writer can write a profile with voids: the derived ground uses one |
| Room height                                                                | Rooms are 2D outlines, so an `IfcSpace` has no volume. Only `INTERNAL` spaces are written                                                                                                   |
| Non-rectangular openings (arched, round)                                   | An opening is a box, or a splayed profile                                                                                                                                                   |

## Interiors and services

- **Furnishing depth.** Only `IfcFurniture` is used, so no `IfcSystemFurnitureElement` (kitchen
  units, wardrobes). Five `IfcSanitaryTerminal` values are used; bidet, cistern, urinal and the
  rest are not.
- **Services.** The only distribution elements are gutters and downpipes (`IfcPipeSegment`). There are
  no lights, sockets, switches, radiators, boilers or ducts, no pipe fittings (bends, offsets,
  hoppers), no `IfcDistributionPort` or `IfcRelConnectsPorts`, and no `IfcDistributionSystem`
  (`RAINWATER`), `IfcSystem` or `IfcZone`. A gutter and downpipe are linked to their hole only by
  `outletId` in the model.

## How the geometry is written

- **Shared geometry.** A type has no `IfcRepresentationMap` and an instance no `IfcMappedItem`, so
  ten identical chairs write their geometry ten times. The type should hold the shape.
- **Profiles and solids.** Only rectangular and arbitrary-polygon extrusions are used: no circle
  or I-shape profiles, no `IfcSweptDiskSolid` (round rails, pipes) and no revolved solids.
- **Other representations.** There is no `Box` or `Clearance` representation (the door swing is
  drawn in the plan, not written to the IFC), and no 2D annotation (`IfcAnnotation`, dimensions,
  `IfcGrid`).

## Project and interop

- **One way.** The pipeline goes model to IFC and never back; there is no IFC import.
- **IFC4 only.** IFC4.3 is the current ISO standard. IFC2x3 is what older tools still export.
- **One format.** No `.ifcZIP`, `ifcJSON` or ifcXML.
- **No IDS.** buildingSMART's Information Delivery Specification checks the same kind of thing as
  `npm run check`, and IfcOpenShell, which [validation](ifc.md#2-ifcopenshell-validation) already
  uses, supports it.
- **No owner or application.** Allowed in IFC4. The fixed header is deliberate: it keeps the output
  byte-identical ([GlobalIds](ifc.md#globalids)).

## Where to start

This order is a judgement, not a decision. The first three keep the schema small.

1. **Quantities, and a few `Pset_*Common` values.** Quantities are already computed. The psets need
   a wall `external` flag and defaults. It makes the IFC useful in Bonsai and for take-offs.
2. **Room height, and `IfcRelSpaceBoundary`.** It turns rooms into volumes.
3. **Site location.** `northAngle` is already written; a place on Earth is the rest.
4. **Holes in slabs.** The first thing a real two-storey model is likely to need (a stairwell).
5. **Ceilings.** Roofs (ELM-31), roof windows (ELM-32) and dormers (ELM-41) are done; ceilings
   remain.

Types for walls and slabs, `IfcMappedItem`, IDS and IFC4.3 are worth doing, later.
