# IFC output

`npm run build` writes `out/<name>.ifc` (IFC4, STEP format) from `out/<name>.building.json`
using [web-ifc](https://github.com/ThatOpen/engine_web-ifc) 0.0.80. The writer is
`src/backend/ifc/writer.ts`. Never write or patch IFC by hand. Change the model or the writer instead. What the file leaves out
is listed in [IFC coverage](ifc-coverage.md).

## Spatial structure

```
IfcProject  project.id
└─ IfcSite  site.id
   ├─ IfcGeographicElement (TERRAIN)  Tag ground-level    the derived ground (see below)
   ├─ IfcGeographicElement (TERRAIN)  Tag ground-context-infill[:group]   only with context models: the ground their holes cut out
   └─ IfcBuilding  building.id            (ElevationOfTerrain = building.groundLevel, 0 when omitted)
      └─ IfcBuildingStorey  storey.id        (Elevation = storey.elevation)
         ├─ Pset_BuildingStoreyCommon.AboveGround   whether the storey is above ground (see below)
         ├─ IfcWall … IfcSlab … IfcDoor … IfcWindow   contained in the storey
         ├─ IfcBeam … IfcRailing … IfcFurniture … IfcSanitaryTerminal   contained in the storey
         ├─ IfcPipeSegment (GUTTER, RIGIDSEGMENT)   gutters and downpipes, contained in the storey
         ├─ IfcChimney  chimney.id             chimney stacks, contained in the storey
         ├─ IfcCovering (ROOFING)  canopy.id   door canopies, contained in the storey, covering their wall
         ├─ IfcCovering (MOLDING)  surround.id  door surrounds, contained in the storey, covering their wall
         ├─ IfcElementAssembly (TRUSS)  truss.id  contained in the storey
         │  └─ IfcMember (RAFTER, RAFTER, COLLAR)   aggregated under the truss
         ├─ IfcStair  stair.id               contained in the storey it climbs from
         │  └─ IfcStairFlight (flights, winders) … IfcSlab (LANDING)   aggregated under the stair
         └─ IfcSpace  room.id                            aggregated under the storey
```

Units: millimetres for length, m² for area, m³ for volume and radians for plane angle.

### Ground level

A model with [context models](modelling.md#context-models) has a hole in its ground where each one stands, so its basement or a sunken area shows. The ground those holes cut out is a second `IfcGeographicElement` (`TERRAIN`, Tag `ground-context-infill`), which the viewer shows while Context is off. A model whose context is in more than one [group](modelling.md#context-models) has one such element for each group instead, cut by that group's context models alone, with the Tag `ground-context-infill:<group identifier>` (`ground-context-infill:culver-park`), so the viewer can fill the holes of the groups it hides. A model with no context has no such element.

The building's `groundLevel` (mm, on the datum of storey `elevation`; 0 when the model omits it)
is written as `IfcBuilding.ElevationOfTerrain`. Every storey also gets a
`Pset_BuildingStoreyCommon` with one property, `AboveGround`, an `IfcLogical` worked out from the
levels, never authored:

| `AboveGround` | When                                                                      |
| ------------- | ------------------------------------------------------------------------- |
| `TRUE`        | the storey's floor is at or above the ground level                        |
| `FALSE`       | otherwise, and nothing on the storey reaches higher than the ground level |
| `UNKNOWN`     | anything else: the storey is partly above ground                          |

"Reaches" is the highest top of the storey's walls, openings, slabs, railings, beams, trusses, gutters, downpipes, chimneys, canopies, surrounds, furnishings, a
dormer's walls and window, and the storey a stair climbs to; roofs are left out. The rule is `groundStatus` in
`src/shared/geometry/ground.ts`, shared with the plan drawings, so the two agree. A basement whose
walls rise above the ground, such as elmstead's against its street, is `UNKNOWN`, not `FALSE`.
The rest of `Pset_BuildingStoreyCommon` is not written ([IFC coverage](ifc-coverage.md)).

The ground itself is written too: one `IfcGeographicElement` of type `TERRAIN`, named Ground and
tagged `ground-level`, contained in the `IfcSite`. It is a 100 mm slab whose top is at the ground
level, covering the building's plan extent plus a margin on every side, in the `terrain` colour,
**with holes where the building stands and over a sunken slab** (an `IfcArbitraryProfileDefWithVoids`), so
that it does not run through a basement or cover a sunken area. The footprint is the union of every
storey's walls, rooms and non-ground slabs, plus any slab whose top is below the ground level,
whatever its material, and the plan of every stair in a storey below the ground level, so a stair
cut down into the ground stands in an open well. A slab with `material: "ground"` at or above the
ground level is ground, not building, and makes no hole; a courtyard open to the sky at the ground
level is ground.
The margin is derived from the building's height: at least 5 m, and otherwise the tallest point
above the ground level (roof ridges included) divided by `tan 20°`, the lowest the viewer's sun
sits, plus 2 m for the viewer's soft shadow edge — so a low sun's shadow lands on the ground rather
than past it.
It is derived by `groundSurface` in `src/shared/geometry/ground.ts`, never authored, and the viewer
shows this element. A model with nothing to size it by (no walls, slabs, rooms, railings,
furnishings or roofs) has none. It is flat, at one level: it says nothing about slope.

#### Known limit

The hole is cut for walls, rooms and non-ground slabs, and for any slab whose top is below the
ground level, not for stairs or railings of their own. A stair or railing below the ground level
shows only if it lies within a wall, room or slab that makes a hole: elmstead's front external stair
sits inside the basement slab's outline, so it is in the hole. A ground-material slab at or above
the ground level makes no hole.

### The ground in other tools

How other tools treat the ground, for judging what a file from here will look like elsewhere. This
is general background, not a test of each product, so check a tool's behaviour before relying on it.

| Tool                                                 | The ground                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| IFC itself                                           | A separate element: an `IfcGeographicElement` (`TERRAIN`) in IFC4, or geometry on the `IfcSite` in IFC2x3, usually a triangulated survey surface. `ElevationOfTerrain`, `RefElevation` and `AboveGround` are plain attributes, so many files have no ground geometry at all.                                                                                                                                                                                 |
| Authoring tools (Revit, ArchiCAD)                    | A topographic surface or mesh with contours, slopes and subregions. A building pad or excavation cuts it where the building stands, with side faces. Exporting it to IFC is often an option that is off or partial.                                                                                                                                                                                                                                          |
| IFC viewers (Navisworks, Solibri, BIMvision and kin) | Terrain is one more opaque element. It can hide a basement from outside, so the usual fixes are to hide the site class or use a section box. There is generally no fade and no ground switch, only per-class visibility.                                                                                                                                                                                                                                     |
| GIS and city viewers (Cesium, ArcGIS)                | Terrain is the base layer and the building is placed on it with a map conversion. The ground can be made translucent or clipped around the building, which is the closest match to our hole.                                                                                                                                                                                                                                                                 |
| This repo                                            | A derived flat slab at `groundLevel` with holes over the building and any sunken slab, a light grey 10% transparent `terrain` colour, a margin of at least 5 m and enough to carry the building's longest shadow at the sun's lowest elevation, the viewer drawing a viewer-only horizon field beyond it (reaching the horizon in every direction, drawn from below as well) and a Ground switch (`?ground=0\|1`). See [Rendering](rendering.md#the-viewer). |

What follows from the difference: ours is flat, so cutting the hole is just removing the footprint
and there are no cut-side faces to build; and because it is derived, every model gets a ground
without anyone surveying a site. What it gives up is slope, contours and any ground that is not
level.

## Element mapping

| Model                        | IFC                                                                                                                                                 | Geometry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wall                         | `IfcWall` (`NOTDEFINED`)                                                                                                                            | `Axis` polyline and `Body` extruded rectangle. Local X runs along the wall and the origin is at the wall start, offset by its justification                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Opening                      | `IfcOpeningElement` + `IfcRelVoidsElement`                                                                                                          | box the size of the opening, extended 10 mm past each face of the wall so the cut is clean. A window with a `reveal` is an `IfcArbitraryClosedProfileDef` of its plan outline instead, square from one face to the middle of the wall and splayed to the other, its splayed jambs carried on 10 mm past the face                                                                                                                                                                                                                                                                            |
| Door                         | `IfcDoor` + `IfcRelFillsElement`                                                                                                                    | 50 mm leaf in the opening. An internal door's leaf is a four-panel door instead (see [Internal doors](#internal-doors)); a door whose design has glazing has a glazed leaf (see [Glazed doors](#glazed-doors)); with its component's frame, three 70 mm deep `frame`-coloured pieces (jambs and head) and the leaf shrunk to fit inside them. `OperationType` is `SINGLE_SWING_LEFT` or `SINGLE_SWING_RIGHT` from `swing`, or `DOUBLE_DOOR_SLIDING` / `SLIDING_TO_LEFT` when the door has `sliding: true`, or `ROLLINGUP` when it has `rolling: true` (see [Rolling doors](#rolling-doors)) |
| Doorway                      | `IfcOpeningElement` + `IfcRelVoidsElement` only                                                                                                     | no `IfcDoor` or `IfcRelFillsElement`; the opening's `Tag` is the doorway id and its `Name` the doorway's name                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Recess                       | `IfcOpeningElement` `RECESS` + `IfcRelVoidsElement` only                                                                                            | a box from the wall's face inward by `depth`, 10 mm past the face so the cut is clean; no filling. The `Tag` is the recess id, but a viewer builds no mesh for an unfilled opening, so it is only in the file                                                                                                                                                                                                                                                                                                                                                                               |
| Window                       | `IfcWindow` + `IfcRelFillsElement`                                                                                                                  | 50 mm glazing panel per pane and a 70 mm deep `frame`-coloured box per frame piece and glazing bar, none overlapping; the frame is its component's, or a 50 mm default when it has none (`src/shared/geometry/window.ts`), and an [external sill](#window-sills) board unless the window has `externalSill: false`                                                                                                                                                                                                                                                                          |
| Slab                         | `IfcSlab` (`FLOOR`)                                                                                                                                 | outline extruded up to `elevationOffset`, `thickness` deep                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Beam                         | `IfcBeam` (`BEAM`)                                                                                                                                  | the top-face prism from `src/shared/geometry/beam.ts`: a parallelogram profile in the vertical plane of the run, extruded horizontally across the `width` and centred on the plan line. Local X runs along the plan run, local Y is up and local Z is across, so the depth is square to the top face                                                                                                                                                                                                                                                                                        |
| Truss                        | `IfcElementAssembly` (`TRUSS`, `AssemblyPlace` `SITE`), contained in the storey                                                                     | none. A container only, aggregating its two `IfcMember` (`RAFTER`) top chords and one `IfcMember` (`COLLAR`) by `IfcRelAggregates`. Every member carries the truss's `Tag` and a derived GlobalId and `Name` (`<id> start chord`, `<id> end chord`, `<id> collar`), so the viewer and the diff see one element                                                                                                                                                                                                                                                                              |
| Gutter                       | `IfcPipeSegment` (`GUTTER`), contained in the storey                                                                                                | the U section from `src/shared/geometry/gutter.ts`, extruded along the run: local Z is the run's 3D direction (falling towards `end`), X is horizontal across it, Y is up within the run's vertical plane. The ends are square to the run, not plumb; the volume is unaffected. `drainage` colour. `outletId` writes nothing                                                                                                                                                                                                                                                                |
| Downpipe                     | `IfcPipeSegment` (`RIGIDSEGMENT`), contained in the storey it is authored on, even where it reaches other storeys                                   | an `IfcCircleHollowProfileDef` (outside radius, wall thickness) extruded up from `bottom`; `drainage` colour. `outletId` writes nothing                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Chimney                      | `IfcChimney` (`NOTDEFINED`), contained in the storey it is authored on, even where it reaches other storeys                                         | the body from `src/shared/geometry/chimney.ts`, extruded vertically from `bottom` to `top` less the cap: local X runs along the run, local Y across it, local Z up. The cap is a second solid, `projection` proud on every side, reaching `top`; each pot is a solid circle (`IfcCircleProfileDef`) rising from `top`, evenly spaced along the run. All in one `IfcShapeRepresentation`. `chimney` colour                                                                                                                                                                                   |
| Surround                     | `IfcCovering` (`MOLDING`), contained in its storey and related to its host wall by `IfcRelCoversBldgElements`                                       | the band's non-overlapping boxes from `src/shared/geometry/surround.ts`: two jambs from `sillHeight` up by `height`, a head across the outer run above them, and a bottom band only when `sillHeight` is above 0. Each spans from 20 mm inside the wall face to `proud` out. All in one `IfcShapeRepresentation`, `surround` colour, the surround's own `Tag`                                                                                                                                                                                                                               |
| Canopy                       | `IfcCovering` (`ROOFING`), contained in its storey and related to its host wall by `IfcRelCoversBldgElements`                                       | the board's plan rectangle from `src/shared/geometry/canopy.ts`, extruded up from `bottom` by `depth`, plus one console per corbel: its side elevation (across, up) extruded along the wall. The board and corbels embed 20 mm into the wall so no face is coincident with it. All in one `IfcShapeRepresentation`, `canopy` colour, the canopy's own `Tag`                                                                                                                                                                                                                                 |
| Truss member                 | `IfcMember` (`RAFTER` or `COLLAR`), aggregated under its truss                                                                                      | a beam-like prism from `src/shared/geometry/beam.ts`. The chords run from a foot's `baseTop` to the apex's `apexTop`; the collar is horizontal with its top face at `collarTop` and spans between the chord top lines. The members may overlap at their joints; the round-trip sums their volumes                                                                                                                                                                                                                                                                                           |
| Stair                        | `IfcStair`, `PredefinedType` from its flights' turn, or its winder's                                                                                | none. A container only, so its geometry is counted once, through its flights, winders and landings, which are aggregated under it by one `IfcRelAggregates`                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Stair flight                 | `IfcStairFlight` (`STRAIGHT`), aggregated under its stair                                                                                           | the stepped side profile with a flat tapered soffit (a hollow waist, not a solid block; a flight with `solid` is filled straight down to its base instead) extruded across the flight's `width`. Local X runs along the flight and local Y is up, so the extrusion goes across. `NumberOfRisers`, `NumberOfTreads` (risers − 1), `RiserHeight` and `TreadLength` are the derived values                                                                                                                                                                                                     |
| Stair winder                 | `IfcStairFlight` (`WINDER`), aggregated under its stair                                                                                             | one extruded solid per tread, the tread's plan polygon rising k risers from the winder's base, or from one riser below it for a closing winder, so the treads together fill the winder's outline. `NumberOfRisers` and `NumberOfTreads` are both its risers, and `TreadLength` is left out                                                                                                                                                                                                                                                                                                  |
| Stair landing                | `IfcSlab` (`LANDING`), aggregated under its stair                                                                                                   | outline extruded down from the landing's derived level by its `thickness`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Railing                      | `IfcRailing` (`HANDRAIL` or `GUARDRAIL`), contained in the storey                                                                                   | `Body`: the top rail swept along the 3D run in the `railing` colour. A free-standing railing adds vertical posts from the walking surface to the rail at both ends and no more than 160 mm apart; a wall-mounted railing has no posts. `HANDRAIL` when wall-mounted or its effective bases differ; `GUARDRAIL` when free-standing and level                                                                                                                                                                                                                                                 |
| Furnishing (furniture kinds) | `IfcFurniture`, `PredefinedType` `BED`, `CHAIR`, `DESK`, `FILECABINET`, `SHELF`, `SOFA` or `TABLE`, contained in the storey                         | `Body`: one extruded rectangle per part (a chair is legs, a seat and a back), in the `furniture` colour, and `FootPrint` (`Curve2D`): the overall outline. Placed at the footprint centre with the rotation as the placement's X direction, its base at the storey floor plus `elevationOffset`. The parts never overlap, so the body's volume is the sum of theirs (`src/shared/geometry/furnishing.ts`)                                                                                                                                                                                   |
| Furnishing (sanitary kinds)  | `IfcSanitaryTerminal`, `PredefinedType` `BATH`, `SHOWER`, `SINK`, `TOILETPAN` (`toilet`) or `WASHHANDBASIN` (`wash-basin`), contained in the storey | the same, in the `sanitary` colour; a bath, shower, sink and basin are a base with a rim round a recess                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Furnishing type              | `IfcFurnitureType` or `IfcSanitaryTerminalType`, one per kind used, declared in the project and linked to its furnishings by `IfcRelDefinesByType`  | none. `Name` is the kind, `ElementType` and `Tag` its id, and `PredefinedType` the same value as its furnishings. Written only for the kinds a model uses; `AssemblyPlace` is `NOTDEFINED`                                                                                                                                                                                                                                                                                                                                                                                                  |
| Door component               | `IfcDoorType` (`DOOR`), declared in the project (`IfcRelDeclares`), linked to its doors by `IfcRelDefinesByType`                                    | none. `Name` is the component name, `Tag` its id. `OperationType` is `NOTDEFINED`, because handing differs door by door; each `IfcDoor` keeps its own — unless every door using the component rolls, then `ROLLINGUP`, or slides, then the sliding value by its leaf count                                                                                                                                                                                                                                                                                                                  |
| Window component             | `IfcWindowType` (`WINDOW`), declared and linked the same way                                                                                        | none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Room                         | `IfcSpace` (`INTERNAL`)                                                                                                                             | `FootPrint` 2D outline only, because rooms have no height yet. `Name` is the room id and `LongName` the room name                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

- Every element's `Tag` is its model id, and its `Name` is the model `name` (falling back to the id).
- Window partitioning follows the glazing grid, on both the type and each instance: one pane is
  `SINGLE_PANEL`; two side by side or stacked are `DOUBLE_PANEL_VERTICAL` or
  `DOUBLE_PANEL_HORIZONTAL`; three side by side or stacked are `TRIPLE_PANEL_VERTICAL` or
  `TRIPLE_PANEL_HORIZONTAL`. Any other grid, such as 3 × 2, is `USERDEFINED` with
  `UserDefinedPartitioningType` `"3x2 grid"`. IFC4 has no `MULTIPLE_PANEL` value. An [arched window](#arched-window-heads)'s
  **instance** is `USERDEFINED` `"ARCHED"` (its grid fans into the curve, which no panel count names);
  its shared **type** keeps the design-based value, since the arch is the instance's, not the component's.
- Walls, slabs, doors, glazing, frames and glazing bars, stair flights, winders and landings, railings,
  beams, truss members, gutters, downpipes, chimneys, canopies, surrounds, furnishings and roof planes carry `IfcStyledItem` surface colours (see [Colours](#colours)). They are only so the elements can
  be told apart in any viewer; they have no building meaning.
- A stair's `PredefinedType` comes from the turning angle between its flights: one flight is
  `STRAIGHT_RUN_STAIR`, two flights at 0°, 90° or 180° are `TWO_STRAIGHT_RUN_STAIR`,
  `QUARTER_TURN_STAIR` or `HALF_TURN_STAIR`, and anything else is `NOTDEFINED`. A stair with a
  winder is typed by it instead: one winder at either end and one flight, the winder turning through
  90° (within 1°, because its angle comes from an outline of whole millimetres), is
  `QUARTER_WINDING_STAIR`; a winder, a flight and a second winder, both turning through 90°, is
  `TWO_QUARTER_WINDING_STAIR`; and any other stair with a winder is `NOTDEFINED`. These are the IFC4
  attribute names: IFC2x3 called the stair's `ShapeType` and a flight's `NumberOfRiser`, and IFC4
  rejects both spellings.
- A roof is an `IfcRoof` with no body, contained in its storey, aggregating one `IfcSlab` `ROOF` per
  plane, so its geometry is counted once, through its planes. It is `FLAT_ROOF` when every plane is
  flat, `SHED_ROOF` for a single pitched plane, and `NOTDEFINED` otherwise (gable and hip are not
  told apart). A plane's `IfcExtrudedAreaSolid` lies in its underside (local X along the eaves, Y up
  the slope, Z the upward normal), with the outline's true shape as its profile, and is extruded
  along global +Z, oblique in that frame, by `thickness / cos(pitch)`: its edges are plumb.
- A roof window is an `IfcOpeningElement` that voids its plane's `IfcSlab`, placed in the plane's
  frame and extruded along the plane's normal (square to the slope) from 10 mm under the underside to
  10 mm over the top surface, filled by an `IfcWindow` `SKYLIGHT` contained in the storey. The window
  is a wall window's panes, frame and bars laid in the slope: across along the eaves, up the slope,
  and depth into the roof, with the frame's outer face in the top surface. Its `IfcWindowType` is
  `SKYLIGHT` when only roof windows use the design. The round-trip takes width × height × thickness
  off the plane for each.
- A dormer is an `IfcBuildingElementProxy` (`USERDEFINED`, `ObjectType` "Dormer") contained in its
  storey, with no body, aggregating three `IfcWall`s (front and two cheeks), an `IfcSlab` `ROOF`
  and an `IfcWindow` `WINDOW`. Every part carries the dormer's `Tag` and a derived GlobalId, so the
  viewer and the diff see one element. The host plane is voided by an `IfcOpeningElement` with no
  filling; the round-trip takes width × depth × thickness off the plane and sums the dormer's parts
  under its Tag. A dormer window counts as a wall window for its `IfcWindowType`, so a design shared
  with a roof window is `WINDOW`, not `SKYLIGHT`.
- Door handing follows the IFC4 convention: look at the door from the side it opens towards. If
  the hinge is on your left, it is `SINGLE_SWING_LEFT`.

## Internal doors

A door is **internal** when a room of its storey lies on each side of its wall: the writer looks
100 mm beyond each face of the wall, level with the middle of the door (`isInternalDoor` in
`src/shared/geometry/door.ts`). Its leaf is then a four-panel door, with nothing in the model to
configure:

- a framework of stiles, rails and muntins, 100 mm wide and 50 mm deep (`door` colour, or
  `doorPvc` for a PVC door);
- two equal columns and two rows, the upper panels taller (rows 2 : 3);
- a 20 mm panel in each cell (`doorPanel` colour, or `doorPvcPanel` for a PVC door), centred in the
  framework's depth so it is recessed 15 mm on each face.

The pieces tile the leaf, inside the frame if there is one, and are all part of the one `IfcDoor`.
A door whose design has glazing takes the glazed leaf below. Every other door (an external door, a
door in a wall with no room on one side or the other, or a leaf too small for the rails) keeps one
plain 50 mm leaf. The plan is not affected: it draws the leaf's outline and swing. The round-trip
expects the framework at 50 mm plus the panels at 20 mm.

## Glazed doors

A door whose component has `glazing` has a glazed leaf instead of the plain or four-panel one. The
leaf keeps stiles and a head rail `railWidth` wide (100 mm without it), is solid from its bottom
edge up to the glazing's `solidHeight` (default the rail width), and is glass above that:

- stiles and head rail `railWidth` wide (100 mm without it), bars `barWidth` wide, all 50 mm deep
  and in the design's framing
  colour (`door`, or `doorPvc` for a PVC door);
- `columns` and `rows` pane ratios, as a window's, sharing out the glass area left after the bars,
  with the window's optional `rowColumns` per row;
- one 20 mm pane in each cell (`glazing` colour), centred in the leaf so it is recessed 15 mm on
  each face.

The pieces tile the leaf, inside the frame if there is one, and are all part of the one `IfcDoor`.
A leaf too small for its stiles and bars is one plain 50 mm panel, and `build` reports an ERROR
rather than let that happen silently. For a swinging door the plan is not affected: it draws the
leaf's outline and swing. The round-trip expects the framing at 50 mm plus the panes at 20 mm.

A sliding door (`sliding: true` on the opening) has one leaf per glazing column: their ratios share
the leaf space with no bars between, each leaf with its own stiles, head rail, solid lower leaf and
glass grid, abutting stile to stile; any leaf too small for its glass leaves the whole door one
plain panel. Its `OperationType` is `DOUBLE_DOOR_SLIDING` with more than one leaf,
`SLIDING_TO_LEFT` with one, and a component used only by sliding doors carries the same on its
`IfcDoorType`. The plan draws the leaves as parallel lines in tracks across the wall's thickness,
with no swing arc, and the wall-top gap overlay carries the same lines.

### Rolling doors

A rolling door (`rolling: true` on the opening) is a roller shutter. Its leaf is a slatted curtain,
whatever its design: floor(height / 100) slats from the bottom on a 100 mm pitch, each but the top
one 90 mm high and 50 mm deep in the design's framing colour, with a 10 mm groove 20 mm deep in the
design's panel colour above it; the top slat takes what is left (100 mm up to just under 200 mm)
with no groove. A leaf under one pitch high is a single slat, and one its frame fills has none.
The slats and grooves tile the leaf, and a design's `frame` is the curtain's
guides and head. Its `OperationType` is `ROLLINGUP`, and a component used only by rolling doors
carries the same on its `IfcDoorType`. A rolling door's design may not have glazing (`build`
reports an ERROR). The coil box above the opening is not modelled.

The leaf (curtain, guides and head) is centred in its wall's thickness, as every door's is, unless
the door sets `leafAt: { face, setback? }` (see [Door leaf position](#door-leaf-position)).

### Door leaf position

A door's leaf, of any kind, is centred in its wall's thickness unless the door sets
`leafAt: { face, setback? }`. Then the `IfcDoor` is placed so its body's
face is `setback` (default 0) back from that face of the wall. The opening still cuts the wall's
full thickness, so the rest of the depth shows as a reveal. The body is 70 mm deep for a door whose
design has a frame (the frame's depth) and 50 mm, the leaf alone, for one without.

## Window sills

IFC has no sill entity. A wall window's external sill is one more solid in its `IfcWindow` `Body`, in
the `sill` colour (white, to match the window frames), so the viewer and the snapshots show it with no further code
(`src/shared/geometry/sill.ts` is the one place its size and side are decided):

- 60 mm proud of the outer face, 30 mm thick, 20 mm into the wall, its top 1 mm below the opening's
  bottom (so it does not share a plane with the wall's own sill face), as wide as the opening at that face (a reveal splayed to it widens it) plus a 50 mm horn each side.
- The outer face is the one with no room beside it, found like an internal door's sides: a room on
  one side means the other is outside; none on either side means the wall's right face; rooms on
  both sides mean no sill.
- A dormer window's board sits on its front wall's outer face (the front wall's local Z = 0, outwards
  negative), 60 mm proud and 20 mm in, with the same horns.
- `externalSill: false` writes none. A roof window never has one.

Every wall and dormer window also carries `Pset_WindowCommon.HasSillExternal`: TRUE when a board is
written, FALSE otherwise (switched off, or internal). There is one set per value, shared by the
windows with it through one `IfcRelDefinesByProperties`, and written only if some window uses it.
Roof windows carry no property set.

## Arched window heads

A window with `arch: { rise }` ([modelling](modelling.md#arched-heads)) has a circular head over the top
`rise` of its `height`: the arc springs at `height − rise` and reaches its apex at `height`. `rise =
width/2` is a semicircle, less is segmental. The arc is exact (`src/shared/geometry/arch.ts`), but the
IFC profiles **tessellate** it into 64 straight steps (`ARCH_SEGMENTS`) — an `IfcArbitraryClosedProfileDef`
over a polyline, the same construction a covering's face uses, which web-ifc meshes exactly.

- **Void:** the elevation outline (rectangle to the springing, arc to the apex, `archOpeningOutline`)
  extruded **across** the wall, `thickness + 2·OPENING_CLEARANCE` deep from 10 mm outside a face — a
  rotated `IfcAxis2Placement3D`, as a pitched wall's body. A square window keeps its rect void.
- **Filling:** the glazing (panes and bars) clips to a **concentric inner arc** (same centre, radius less
  the frame width) so glass fills into the curve; the head frame is a concentric band of constant
  perpendicular width between the jambs (`archHeadBandOutline`), and the jambs rise to the outer arc.
  Each piece extrudes across its depth; pieces below the springing stay rectangular. `OverallHeight` is
  `height` (the apex). A piece wholly above the arc clips to nothing and is left out.
- **Covering:** on a covered wall the hole's top follows the arc, the jambs rise only to the springing,
  and a curved head return (the band of covering thickness under the arc, `archHeadBandOutline`) lines
  the head reveal along the curve.

Because the writer extrudes the _same_ polyline outlines the round-trip measures, the meshed volume
equals the expected volume exactly — no measured tessellation deficit is needed (unlike a true IFC
circle). The chord error against the true arc is under 0.01% at 64 steps. The exact integral areas still
govern the geometry's semantics and the checks. v1 requires the springing at or above the plan cut, so
the plan section stays in the rectangular body and the plan symbol is unchanged.

## Colours

The surface colours are the `STYLES` table in `src/shared/ifc/styles.ts`: `wall`, `slab`, `ground`, `terrain`, `door`, `doorPanel`,
`glazing`, `frame`, `sill`, `stair`, `railing`, `furniture`, `sanitary`, `roof`, `structure`, `drainage`, `chimney`, `canopy`, `surround`, `paving`, `grass`, `soil`,
`doorPvc` and `doorPvcPanel`. They are presentation only, but the viewer depends on them:

- `styleOfColour` in `src/frontend/scene/style-of.ts` matches each material's colour to the nearest `STYLES`
  entry, within a distance of 0.02 in three.js's linear working space, and `patchMaterial` in
  `src/frontend/main.ts` repaints what it recognises. In plan style a `wall` entry gets charcoal tops, a `sill` entry is charcoal all over, a
  `slab`, `ground`, `paving`, `grass` or `soil` entry has its tops discarded, and a `stair` entry gets tread bands.
- So **a new entry must be well clear of every existing one**, above all `wall`, `slab` and
  `ground`. A colour too close to `wall` has its upward faces painted charcoal; too close to `slab`
  and they vanish. An element the viewer should leave alone needs a colour no entry is near.
- `tests/ifc.test.ts` checks the `ground`, `paving`, `grass`, `soil`, `doorPvc`, `doorPvcPanel`, `furniture`, `sanitary` and `roof` distances in linear RGB,
  `tests/sill-ifc.test.ts` the `sill`, `tests/structural.test.ts` `structure`, `tests/rainwater.test.ts` `drainage`, `tests/chimney.test.ts` `chimney` and `tests/canopy.test.ts` `canopy` and `tests/surround.test.ts` `surround`. The others are not tested. When adding an entry,
  compute it against each existing one and check the element in the viewer in plan style and with
  `?style=ifc`.
- The plan has its own colour table ([Rendering](rendering.md#colours)). The two tables are
  separate, and each has its own rule.

A wall's covering ([Wall coverings](modelling.md#wall-coverings)) is the one exception: it is an `IfcCovering`
(`CLADDING`) with an `IfcSurfaceStyle` in the colour the model gives it, which is not in `STYLES`. The viewer
knows it by the colours the model's JSON names, so a covering colour should not be close to a table entry.
A dormer cheek's outer face is a thin skin in the `roof` colour over the `wall` body.

## GlobalIds

GlobalIds are **deterministic**:

1. Make a UUIDv5 from the project namespace `ccd47317-e750-4598-9af4-4e20a6f6deca` and a key.
2. Compress it to IFC's 22-character base-64 form.

The key is the element id for elements. Things that have no id of their own get a derived key:

| Entity                                                                                | Key                                                           |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| opening element for `door-front`                                                      | `door-front#opening`                                          |
| doorway opening element                                                               | the doorway id, e.g. `doorway-west` (there is no door entity) |
| recess opening element                                                                | the recess id, e.g. `recess-alcove-front`                     |
| voids / fills relationships                                                           | `<id>#voids`, `<id>#fills`                                    |
| storey containment / space aggregation                                                | `<storey>#contains`, `<storey>#spaces`                        |
| a storey's property set, and the relationship that attaches it                        | `<storey>#common`, `<storey>#common-rel`                      |
| the derived ground, and its containment in the site                                   | `<building>#ground`, `<building>#ground-contains`             |
| other aggregations, including a stair's flights, winder and landing under their stair | `<parent>#aggregates`, e.g. `stair-main#aggregates`           |
| a truss's chords and collar                                                           | `<truss>#chord-start`, `<truss>#chord-end`, `<truss>#collar`  |
| door or window type                                                                   | the component id, e.g. `door-type-internal`                   |
| furnishing type, and its instances                                                    | `furnishing-type#<kind>`, `furnishing-type#<kind>#instances`  |
| its instances / the project's type declarations                                       | `<component>#instances`, `<project>#types`                    |

As a result:

- The same model always gives a byte-identical IFC. The header timestamp is fixed at
  `1970-01-01T00:00:00` and the authorization is `'none'`.
- Moving or resizing an element keeps its GlobalId, so IFC tools see the same element, changed.
- Renaming an id produces a new GlobalId.

The implementation is in `src/backend/ifc/guid.ts`. `tests/guid.test.ts` checks it against the RFC 4122
UUIDv5 vector and IfcOpenShell's own GUID compression.

## Verification

`build` checks every IFC it writes in two independent ways.

### 1. Geometry round-trip (web-ifc)

`src/backend/ifc/roundtrip.ts` re-opens the IFC, meshes every element and compares the mesh volumes with
the model:

- **Wall:** length × thickness × height, minus every opening in it and every recess (width × depth ×
  height). This only matches if the openings and recesses actually cut the wall. An opening cuts width × thickness × height, plus splay ×
  thickness / 2 × height for a splayed reveal (the two triangles at its jambs, splay being
  thickness / 2 × tan(angle)). So a void that is square when the model says splayed fails here. An
  [arched window](#arched-window-heads) cuts its tessellated elevation outline's area × thickness, not
  width × height × thickness — the same outline the void extrudes.
- **Slab:** outline area × thickness.
- **Furnishing:** the sum of its parts' volumes (`furnishingGeometry` in `src/shared/geometry/furnishing.ts`);
  rotation does not change it.
- **Door or window panel:** width × height × 50 mm, except that a four-panel door is its framework at
  50 mm plus its panels at 20 mm, a glazed door its framing at 50 mm plus its panes at 20 mm, and a
  window its panes at 50 mm plus its frame and bars at 70 mm. A doorway has no fill, so it has no
  panel volume; its opening still cuts the wall. An [arched window](#arched-window-heads) sums its
  pieces' arc-clipped polygon areas at those depths, the same outlines the filling extrudes.
- **Window sill:** a window's expected volume adds its board, width at the outside face × 60 mm × 30 mm,
  and a dormer's includes its window's; both come from the same `sill.ts` result the writer draws, so
  they cannot drift. `externalSill: false` expects none.
- **Beam:** 3D top-face length × `width` × `depth`, not the plan length.
- **Truss:** the sum of its two chords' 3D length × `width` × `depth` and its collar's length between
  the chord top lines × `width` × `depth`; all three meshes share the truss's `Tag`.
- **Gutter:** the U section's area (`width × depth − (width − 2 × thickness) × (depth − thickness)`) ×
  its 3D run length, not the plan length.
- **Downpipe:** web-ifc meshes the hollow circle as a regular polygon (11 sides for a 68 mm pipe), so the
  analytic `π(R² − r²) × length` is too large. The check reads the side count from the mesh (8
  triangles a side: two walls and two caps), expects the analytic volume times that polygon's area
  ratio, and fails a mesh that is not a whole number of sides.
- **Chimney:** the body's run × `thickness` × its height, plus the cap's outline × its thickness,
  plus the pots. The body and cap are exact boxes. A pot is a solid circle, which web-ifc meshes as
  a 40-triangle polygon at a measured 0.94650 of the analytic area — a ten-segment polygon that is
  not a regular decagon, so the round-trip uses that measured ratio, not the inscribed-polygon
  formula a hollow circle takes. A pot mesh of any other triangle count fails the check.
- **Surround:** the sum of the band's non-overlapping boxes — two jambs, the head, and a bottom band
  when the inner rectangle starts above the floor — each run × height × (`proud` + the 20 mm embed),
  under the surround's own Tag.
- **Canopy:** the board's run × (`projection` + the 20 mm embed) × `depth`, plus twice the console
  profile's area × its `width` when it carries corbels. All exact prisms, summed under the canopy's
  own Tag.

The tolerance is 0.1% relative. A mismatch is an ERROR against the element id.

### 2. IfcOpenShell validation

`validator/validate.py` is a [PEP 723](https://peps.python.org/pep-0723/) script that `uv run`
executes with pinned `ifcopenshell==0.9.0.post1`. It runs `ifcopenshell.validate` with
`express_rules=True`, which checks:

- the schema (entity and attribute types)
- inverse attributes
- IFC4's EXPRESS where-rules, for example `IfcPositiveLengthMeasure.WR1`

Each finding is printed as one JSON line. `src/backend/ifc/validate.ts` turns these into issues:

```
ERROR   wall-south: ifc: Depth: … IfcPositiveLengthMeasure.WR1
```

The validator walks back from the offending geometry to the element that owns it, so findings
name a model id rather than an IFC `#123` line. If `uv` is missing, `build` reports an ERROR
with the hint `brew install uv`.

The bridge runs `validator/validate.py` from the project root, so `build` works from any working
directory. Exit status 1 with a summary is normal (the IFC has findings); a missing summary or any
other exit status is reported as a crash with the last lines of stderr. A stdout line that is not
JSON is reported as an ERROR quoting the line, and the `valid … N errors` count includes it rather
than printing a misleading zero.

To run the validator on its own, on one file or several:

```sh
uv run validator/validate.py out/example-cottage.ifc
uv run validator/validate.py out/elmstead*.ifc
```

Every line names the file it is about (`"file": …`), and each file ends with its own summary, so a
file that fails, or cannot be read, does not stop the rest. `--stdin` reads one path per line instead
and answers each as soon as it is validated, until stdin closes.

Most of the time for one file is fixed: about 1.5 s to start Python and load IfcOpenShell, and about
1.8 s for IfcOpenShell to prepare its EXPRESS rules (it has pytest rewrite the rules' asserts on
every call). `validate.py` prepares them once per process and reuses them for the files after the
first, so a second file costs a fraction of the first. A build keeps up to four validators running
with `--stdin` (fewer on a machine with under eight cores), and sends each IFC to one, rather than
starting a validator per IFC. A validator that dies is reported as a crash against the file it was
on; the files queued behind it go to a new validator, so one IFC that crashes IfcOpenShell fails
only its own build.

#### The validation cache

`build` records each result with no ERROR in `out/.validate-cache/`, keyed by a hash of the IFC's
bytes, of `validator/validate.py`, of `validator/validate.py.lock` (which pins IfcOpenShell) and of
`src/backend/ifc/validate.ts` (which decides how the validator's lines become issues). The
IFC writer is deterministic, so an unchanged model writes the same bytes, and the next build replays
the result without running the validator; its line says so:

```
valid   out/example-cottage.ifc: 0 errors, 0 warnings (ifcopenshell.validate, cached)
```

A result with an ERROR, a crash or unparseable output is never recorded, so a cached result only
ever says the file passed, and a failing file is validated, and fails, on every build. The geometry
round-trip is not cached. Changing the validator script, its lock file or its bridge changes every
key. A result is also recorded only when the validator says it checked the bytes the key was made
from: `validate.py` reads the file once, hashes it (the `sha256` on its summary line) and validates a
copy of those bytes, so another build of the same model replacing `out/<name>.ifc` meanwhile cannot
leave a pass recorded for bytes that were never checked. The
folder keeps the 500 most recent records. `--no-validate-cache`, or `ELMSTEAD_NO_VALIDATE_CACHE=1`,
validates every IFC and neither reads nor writes the cache; CI sets the variable, so CI validates
every file.

## Viewing the IFC

Use `npm run view` (see [Getting started](getting-started.md#the-3d-viewer)), or open the file in
any IFC viewer, such as [Bonsai](https://bonsaibim.org/).
