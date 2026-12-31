# Modelling

A model is a TypeScript module in `models/` that default-exports a `BuildingModel`.

The [start-a-new-building-model](../.agents/skills/start-a-new-building-model/SKILL.md) skill is what to ask and in what
order to build when there is no model yet. The
[edit-an-existing-building-model](../.agents/skills/edit-an-existing-building-model/SKILL.md) skill is the order of
work for changing a model, and says when to stop and add a type to the schema instead.

## Which model to start from

Copy the layout of the model nearest in size to the one you are starting:

| Model                                                                     | Layout                                                                                                                      | Start from it for                                                                                                          |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| [`models/examples/example-cottage/`](../models/examples/example-cottage/) | one `index.ts` with its `constraints.ts`: a ground floor and an attic                                                       | a small model kept in one file. It is also the demo of the roof elements (a roof, dormers, a truss, gutters and downpipes) |
| [`models/williamson-street/`](../models/williamson-street/)               | a folder split by role: `shared.ts`, `components.ts`, and per storey `walls.ts`, `openings.ts`, `rooms.ts`                  | a model of several storeys, which is most houses                                                                           |
| [`models/elmstead/`](../models/elmstead/)                                 | the same split, over nine storeys, with a basement, a rear garden, a rear hall, a street level and two half-landing storeys | the patterns a larger house needs: see [External works](#external-works) and [Half-landing storeys](#half-landing-storeys) |

A model that might later have [revisions](#revisions) must be a folder (an `index.ts`), as all three
are.

A larger model splits across more files in its folder, as in
[`models/elmstead/`](../models/elmstead/):

```
models/elmstead/
  index.ts          defineBuilding(...): site, components, and the nine storeys
                    [basement, garden, rearHall, street, ground, mainHalfLandingStorey, first,
                    atticHalfLandingStorey, attic]
  constraints.ts    real measurements the model must keep (see Constraints)
  shared.ts         dimensions every floor uses: plan axes, outline, wall thicknesses, floor levels
  street.ts         external works: the street-level storey, front steps and railings
  garden.ts         the rear garden, a sunken outdoor storey behind the patio
  extension.ts      the split-level rear extension's walls on the half-landing storeys, and its roof
  components/       door and window designs, shared by every floor
    doors.ts        front door, internal door
    windows.ts      front, bay, dormer, roof and other window designs
    index.ts        the building's `components`
  basement/         one folder per storey
    walls.ts        walls, and the plan positions everything else derives from
    openings.ts     doors and windows: which component, which wall, where, what size, which way it swings
    rooms.ts        room outlines along the wall faces
    index.ts        exports the basement Storey
  rear-hall/        the rear hall between the basement and the ground floor, with its four steps up
  ground/           as basement/, plus
    recesses.ts     the living room's alcoves, cut into the end wall
    stair.ts        the stair to the first floor, and its half-landing storey
  first/            as basement/, plus
    recesses.ts     the dining room's alcoves, above the living room's
    stair.ts        the attic stair, and its half-landing storey
    roof.ts         the front bay's hipped roof
  attic/            as basement/, plus
    layout.ts       the traced positions the attic's walls and rooms share
    roof.ts         the main gable roof
    dormers.ts      the two dormers
    truss.ts        the two collar trusses
    rainwater.ts    gutters and the downpipes that run down to the ground floor
```

Split a storey by role (walls, openings, rooms), not by room: walls and doors are shared between
rooms, and rooms are outlined from wall faces.

Only `index.ts`'s default export is the model; the other files are ordinary modules it imports.
Pass the folder (`models/elmstead`) to the commands, and outputs are named after it.

```ts
import { defineBuilding, m, mm, pt, rectWalls, door, window } from "../../src/backend/model/index.js";

const walls = rectWalls("wall", pt(mm(0), mm(0)), m(8), m(6), { thickness: mm(200), height: m(2.4) });

export default defineBuilding({
  project: { id: "project-demo", name: "Demo" },
  site: { id: "site-default", name: "Default site" },
  building: { id: "building-demo", name: "Demo" },
  storeys: [
    {
      id: "storey-ground",
      name: "Ground floor",
      elevation: mm(0),
      walls: [walls.south, walls.east, walls.north, walls.west],
      openings: [door("door-front", walls.south, m(3.5), { width: mm(900), height: m(2.1) })],
      slabs: [],
      rooms: [],
    },
  ],
});
```

After every change, run `npm run build` and `npm run render`, and look at the plan PNG.

## Units

| Quantity | Unit                           | How to write it               |
| -------- | ------------------------------ | ----------------------------- |
| length   | integer millimetres, type `Mm` | `mm(200)`, `m(2.4)` (2400 mm) |
| angle    | degrees                        | `deg(90)`                     |

- A plain `number` is not an `Mm`, so `thickness: 200` is a type error. Use `mm(200)`.
- `mm()` and `m()` throw if the value isn't a whole number of millimetres. For example,
  `m(1.2345)` throws.
- Do arithmetic on `Mm` values with `add`, `sub`, `neg`, `scale` (rounds to the nearest mm),
  `div` (throws unless the result is a whole number) and `divRound`. All are exported from
  `src/backend/model/index.ts`.

## Coordinates

- Each storey has its own 2D plan: **x points east and y points north**, in mm. The example
  cottage puts the origin at the outside south-west corner.
- Heights are measured up from the storey's `elevation`, which is the finished floor level above
  the building's zero.
- The floor structure that carries a storey belongs to that storey, as its slab: the slab's top is
  at the storey elevation and it extends downwards. Above another storey, set the elevation one
  structure thickness above the lower storey's clear ceiling. Stop the lower storey's walls at the
  clear ceiling, so the slab sits on them and its exposed edge is the 200 mm structure band between
  storeys. The lower storey's clear ceiling is then the slab's underside, and a stair rises the
  floor-to-floor distance — ceiling plus structure — not the clear ceiling alone.
- `site.northAngle` (optional) is the angle of true north, counter-clockwise from plan +y. Leave
  it out if north is straight up the plan. It doesn't change the model's coordinates. `render`
  turns each plan sheet by it, so true north points up the sheet as on a site location plan, and
  the viewer's Top view turns to match.
- `site.frontAngle` (optional) is the angle of the front's outward direction, counter-clockwise
  from plan +y. Leave it out if the front faces plan south. It doesn't change coordinates; the
  viewer's Front/Back/Left/Right elevations align to it. Elmstead sets 90 because its front wall
  is plan west.
- `building.groundLevel` (optional) is the level of the ground against the building, in mm on the
  same datum as storey `elevation`, and it may be negative. Leave it out when the ground floor is
  at ground: it means 0. **Set it whenever the model has external storeys below the ground floor**,
  such as a street level: set it to that level, since the default would call the street below
  ground. It is one level for the whole plot, so a sloping site is an approximation you choose.
  It doesn't change the geometry. It is written to the IFC (`ElevationOfTerrain`, and each
  storey's `AboveGround`, see [Ground level](ifc.md#ground-level)), stated in each plan's title
  block and drawn as the viewer's ground mesh. Elmstead sets it to its street level.

## Ids

- Every element has an `id` in lower-case kebab-case: `^[a-z0-9]+(-[a-z0-9]+)*$`, for example
  `wall-north-1` or `door-front`.
- Ids must be unique across the whole model, including components, and they should not change
  when geometry changes. `check` and `build` report a duplicate against that id.
  The IFC GlobalId is derived from the id, so renaming an element makes it a different element in
  IFC.
- Prefix ids with the element type (`wall-`, `door-`, `window-`, `room-`, `slab-`, `storey-`) so
  that messages and labels are easy to read.

## Elements

| Element                     | Key fields                                                                                                                              | Notes                                                                                                                                                                                                                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Wall**                    | `start`, `end`, `thickness`, `height`, `justification`, `covering?`                                                                     | straight; `justification` is `centre`, `left` or `right`                                                                                                                                                                                                                              |
| **Door**                    | `wallId`, `offsetAlongWall`, `width`, `height`, `sillHeight`, `swing?`, `doorway?`, `sliding?`, `rolling?`, `leafAt?`                   | `kind: "door"`; a doorway has no leaf, component or swing; a sliding door has no swing and is not a doorway; a rolling door has no swing, is not a doorway and does not slide                                                                                                         |
| **Window**                  | `wallId`, `offsetAlongWall`, `width`, `height`, `sillHeight`, `reveal?`, `externalSill?`, `arch?`                                       | `kind: "window"`; has an [external sill](#external-sills) unless `externalSill: false`                                                                                                                                                                                                |
| **Recess**                  | `wallId`, `face`, `offsetAlongWall`, `width`, `depth`, `sillHeight`, `height`                                                           | a blind pocket cut into one face of a wall, such as an alcove, with no filling; see [Recesses](#recesses)                                                                                                                                                                             |
| **Roof window**             | `roofPlaneId`, `offsetAlongEaves`, `offsetUpSlope`, `width`, `height`                                                                   | `kind: "roofWindow"`; a window in a roof plane, such as a Velux, placed and sized on the slope; see [Roof windows](#roof-windows)                                                                                                                                                     |
| **Slab**                    | `outline`, `thickness`, `elevationOffset`, `material?`                                                                                  | top of slab is at storey elevation + `elevationOffset`; the slab extends downwards from there; `material: "ground"` renders an external ground slab, `material: "paving"` a paved surface, `material: "grass"` a grass surface and `material: "soil"` bare earth (default `concrete`) |
| **Room**                    | `name`, `outline`, `dimensionOutline?`                                                                                                  | 2D outline only, for now; `dimensionOutline` optionally gives the part the plan measures, while the label, area and IFC space keep `outline`                                                                                                                                          |
| **Stair**                   | `toStoreyId`, `segments`                                                                                                                | a storey element climbing to a storey above, passing only over floors clear of its footprint; `segments` run bottom to top                                                                                                                                                            |
| **Stair flight**            | `start`, `end`, `width`, `risers`                                                                                                       | `kind: "flight"`; a straight run, centred on its start→end line, of at least 2 risers                                                                                                                                                                                                 |
| **Stair landing**           | `outline`, `thickness`                                                                                                                  | `kind: "landing"`; a flat platform between flights or at the top of the stair, its level derived from the flights below it                                                                                                                                                            |
| **Stair winder**            | `outline`, `pivot`, `entry`, `risers`                                                                                                   | `kind: "winder"`; a fan of equal-angle treads in a convex outline, turning about its `pivot`; the first or last segment of a stair, with a flight at the stair's side of it                                                                                                           |
| **Railing**                 | `start`, `end`, `height`, `startBase?`, `endBase?`, `mounting?`                                                                         | a straight guard or handrail; `height` is to the top of the rail above the walking surface; an omitted base is 0, equal effective bases are level and different bases slope; `mounting` is `free-standing` (default) or `wall`, and a wall-mounted railing has no posts               |
| **Beam**                    | `start`, `end`, `startTop`, `endTop`, `width`, `depth`                                                                                  | a straight structural member at any angle; `startTop`/`endTop` are the top face, `width` is horizontal across the run and `depth` is square to the top face; see [Beams](#beams)                                                                                                      |
| **Truss**                   | `start`, `end`, `apex`, `baseTop`, `apexTop`, `collarTop`, `width`, `depth`                                                             | an A-shaped collar truss: two top chords from the feet to the apex and a horizontal collar; see [Trusses](#trusses)                                                                                                                                                                   |
| **Gutter**                  | `start`, `end`, `startBase`, `endBase`, `width`, `depth`, `thickness`, `outletId?`                                                      | a straight open channel with a fall, draining to `end`; see [Gutters and downpipes](#gutters-and-downpipes)                                                                                                                                                                           |
| **Downpipe**                | `at`, `top`, `bottom`, `diameter`, `thickness`, `outletId?`                                                                             | a vertical round tube that may reach other storeys; see [Gutters and downpipes](#gutters-and-downpipes)                                                                                                                                                                               |
| **Chimney**                 | `start`, `end`, `thickness`, `bottom`, `top`, `justification`, optional `cap`, `pots`                                                   | a rectangular masonry stack on the justified side of its run, from `bottom` to `top` above the storey floor, with an optional cap and pots; may reach other storeys; see [Chimneys](#chimneys)                                                                                        |
| **Surround**                | `wallId`, `face`, `offsetAlongWall`, `width`, `sillHeight`, `height`, `proud`, `bandWidth`                                              | a proud architrave band around a rectangle on one face of a wall; a U at the floor, a ring above it; see [Surrounds](#surrounds)                                                                                                                                                      |
| **Canopy**                  | `wallId`, `face`, `offsetAlongWall`, `width`, `bottom`, `projection`, `depth`, optional `corbels`                                       | a flat hood on one face of a wall, over a door or window, on two console corbels or plain; see [Canopies](#canopies)                                                                                                                                                                  |
| **Furnishing**              | `kind`, `at`, `rotation?`, `elevationOffset?`, `width?`, `depth?`, `height?`                                                            | a piece of furniture or a sanitary fitting from a fixed catalogue of twelve kinds; `at` is the centre of its footprint; an omitted size is the kind's default; see [Furnishings](#furnishings)                                                                                        |
| **Roof**                    | `name?`, `planes`                                                                                                                       | a roof of one or more planes over its storey; ridges and hips are where planes share an outline edge                                                                                                                                                                                  |
| **Roof plane**              | `outline`, `eaves`, `eavesHeight`, `pitch`, `thickness`                                                                                 | one flat, sloping surface; its underside is at `eavesHeight` along the `eaves` line and rises at `pitch` to the line's left; `thickness` is square to the slope                                                                                                                       |
| **Dormer**                  | `roofPlaneId`, `offsetAlongEaves`, `offsetUpSlope`, `width`, `depth`, `frontHeight`, `wallThickness`, `roofThickness`, `roof`, `window` | a projecting dormer on a roof plane, with a shed or gabled roof and a centred window; see [Dormers](#dormers)                                                                                                                                                                         |
| **Door / window component** | `id`, `name`                                                                                                                            | a design (not a size) shared by openings, in the building's `components: { doors, windows }`; written to IFC as `IfcDoorType` / `IfcWindowType`                                                                                                                                       |

- Outlines are open polygons: at least three distinct points, no repeated adjacent points, the
  first point is not repeated at the end, the area is non-zero and the outline does not cross
  itself. Concave outlines are fine.
- The schema does not allow unknown fields, so a typo in a field name is a validation error rather
  than being silently ignored.

### Wall justification

`justification` says where the wall body sits relative to the line from `start` to `end`, looking
from `start` towards `end`:

- `centre`: the line runs down the middle of the wall.
- `left`: the body is on the left of the line, so the line is the right-hand face.
- `right`: the body is on the right of the line.

`rectWalls` draws its walls counter-clockwise with `left` justification, so the rectangle you
give it is the **outside** of the building. The south and north walls run the full width, and the
east and west walls fit between them, so the corners neither overlap nor leave gaps.

### Wall coverings

A wall can carry a `covering`: a finish on one face, such as paint, render or cladding. It is
written to the IFC as an `IfcCovering` (cladding) lying against that face, and the viewer draws it in
its colour.

```ts
wall("wall-front", start, end, {
  thickness,
  height,
  justification: "left",
  covering: { face: "right", colour: "#7b8c4c", thickness: 15 },
});
```

- `face` is the **outward** side, `left` or `right`, looking from the wall's start towards its end.
  Walls drawn counter-clockwise with `left` justification (the helpers' convention) have their
  outside on the `right`.
- `colour` is `#rrggbb`. `thickness` is optional and defaults to 15 mm.
- The covering is open wherever the wall has an opening or a recess through that face. Windows and
  doors are lined (returns) on their jambs, head and sill, and a covered wall that ends free at a
  corner wraps its end face, so the corner is not left bare. A covering also runs down over the
  storey's concrete floor slab, so its edge does not show as a band between storeys.
- Where a covered wall meets a bare wall whose end face is flush with the covered face (a party wall
  at the street front), the covering carries on over that end face. Where two covered walls meet at
  a corner and one's end face is flush with the other's covered face, that covered face's wall owns
  the corner return: its covering carries over the end face and the other wall's covering does not
  wrap there. The bare wall itself stays bare.
- It is presentation only: the wall's volume, openings and checks are unchanged. The IFC's coverings
  have their own Tag, `<wallId>#covering`.
- `rectWalls` takes an optional `covering: { colour, thickness? }` and covers all four outer
  faces; `wall` takes a `covering` option.
- In the viewer, coverings show in the `ifc` and the two Drawing styles and are left out of `plan`
  and `blueprint`. `?exterior=0` leaves them out everywhere ([Rendering](rendering.md)).

### Openings

- `offsetAlongWall` is measured along the wall from its `start` to the near edge of the opening.
- `sillHeight` is measured from the storey floor. Doors have `sillHeight: 0`.
- A doorway is a door with `doorway: true`: it opens the wall with no leaf, component or swing. Use the `doorway()` helper. Give it a `sillHeight` for a hole above the floor, such as a gutter's outlet through a parapet.
- A sliding door is a door with `sliding: true`: its leaves slide in tracks, so the plan draws them
  as parallel lines with no swing arc and the IFC operation is a sliding one. It excludes `swing`
  and `doorway`. Its design's glazing `columns` name the leaves — see
  [Frames and glazing bars](#frames-and-glazing-bars).
- A rolling door is a door with `rolling: true`: a roller shutter, such as a garage door. Its leaf
  is a curtain of horizontal slats that rolls up into the head, so the plan draws a curtain line
  with guide blocks and no swing arc, and the IFC operation is `ROLLINGUP`. It excludes `swing`,
  `doorway` and `sliding`, and its design may have a `frame` (the guides) but not `glazing`.
- A door's leaf stands in the middle of its wall's thickness unless it sets
  `leafAt: { face, setback? }`. Then its body stands against that face (70 mm deep with a frame, the
  50 mm leaf alone without one),
  `setback` back from it (default 0). Examples are a door set flush with the face it opens
  towards, or a roller shutter fitted behind the opening on the inside.
  - `face` is `left` or `right` of the wall's line, looking from its start to its end, as a swing's
    `side` is. The `leafAt(wall, { face: "south" })` helper takes a compass face instead, as
    `door()` does for swings.
  - The IFC places the leaf there, and the plan draws it there: a hinged door's hinge on its body's
    face on the side it opens towards, a sliding door's tracks across its body, where the 3D has its
    leaves, and a rolling door's curtain at its leaf.
  - A doorway has no leaf, so it may not set `leafAt`.
  - The leaf must fit in the wall: `setback` plus the body's depth may be no more than its thickness, or `check`
    reports an ERROR.
- An opening must fit inside its wall: `offsetAlongWall + width` may not exceed the wall length,
  and `sillHeight + height` may not exceed the wall height. Two openings on one wall may touch at
  an edge but may not overlap in both directions. The checks report violations before anything is
  written.
- Door `swing` has two fields:
  - `hinge: "start" | "end"`: which jamb the door is hinged on, the one nearer the wall start or
    the one nearer the wall end.
  - `side: "left" | "right"`: which side of the wall the door opens towards, looking from wall
    start to end.

  If it is left out, the default is `{ hinge: "start", side: "left" }`. For the walls `rectWalls`
  makes, `left` is the inside of the building.

- Give `door()` the swing in plan compass words instead, so it does not depend on which way the wall
  was drawn: `opensInto` is the side of the wall the door opens into and `hingeAt` the end of the
  opening its hinge is at. The helper works out `hinge` and `side` from the wall's direction:

  ```ts
  // Opens into the bedroom, plan south of the wall, hinged on its west jamb.
  door("door-bedroom", bedroomBathroom, offset, internalDoor, internal, { opensInto: "south", hingeAt: "west" });
  ```

  It throws for compass words on a diagonal wall, a side the wall runs along (`east` of a wall
  running east) or an end it runs across. On a diagonal wall, give `opensInto: "left" | "right"` and
  `hingeAt: "start" | "end"`, which are taken as they are. `swing(wall, { opensInto, hingeAt })`
  builds the same value on its own, for a door written by spread in a revision. Reversing a wall
  keeps a compass swing the right way round, but `offsetAlongWall` is still measured from the
  wall's start, so an opening not placed with `centredOn` moves.

#### Splayed reveals

A window's `reveal` angles both jambs out towards one face of the wall, as old houses often do on
the inside to let in more light:

```ts
window("window-living", west, offset, frontWindow, size, { face: "east", angle: deg(45) });
```

- `face` is the plan compass side of the wall the jambs splay towards, worked out into the schema's
  `left` or `right` as a door's `opensInto` is. `left` or `right` (looking from wall start to end)
  is also taken, for a diagonal wall.
- `angle` is how far each jamb turns off square, more than 0° and less than 90°.
- The frame is taken to sit in the middle of the wall. From the other face to the middle the
  reveal is square, and `width` is the width there. From the middle to `face` both jambs splay, so
  at that face the opening is wider by `thickness × tan(angle)`: a 1200 mm window in a 400 mm wall
  at 45° is 1600 mm wide on the splayed face.
- The head and sill stay square. Doors have no reveals.
- The splayed face must still fit within the wall and clear the other openings on it.

#### Arched heads

A window's `arch` gives it a circular head over the top `rise` of its height — a segmental or
semicircular arch, as over a Victorian opening:

```ts
window("window-gable", rear, offset, design, {
  width: mm(1200),
  height: mm(1600),
  sillHeight: mm(450),
  arch: { rise: mm(600) },
});
```

- `rise` is the height of the arch above the springing line, more than 0 and at most half the
  `width`. `rise = width / 2` is a full semicircle; a smaller `rise` is a shallower segmental arch.
- `height` stays the total height to the apex; the arch springs from `height - rise`. The whole
  glazing grid continues into the head, its panes and bars clipped to the arc.
- `arch` excludes a `reveal`. Doors, roof windows and dormers have no arch.
- The springing line must sit at or above the plan cut (1200 mm above the storey floor), so the plan
  section stays rectangular. A low-sill window whose cut would fall in the head is not yet supported.
- The `rise ≤ width/2` and `arch`-excludes-`reveal` rules are enforced by the zod schema on parse, not
  by the exported JSON Schema.

#### External sills

Every window outside the building has an external sill: a board under the opening, 60 mm
proud of the outer face of the wall, so it shows in the 3D views and the silhouette. It is on by
default. Switch it off for one window with `externalSill: false`:

```ts
window("window-bathroom", north, offset, {
  width: mm(600),
  height: mm(900),
  sillHeight: mm(1200),
  externalSill: false,
});
```

- A dormer window takes the same field in its window option (`dormer(…, { …, externalSill: false })`).
  A roof window has no sill.
- The board is 30 mm thick, just below the bottom of the opening, and as wide as the opening at the
  outside face (a [reveal](#splayed-reveals) splayed to that face widens it) plus a 50 mm horn each
  side. It is 60 mm proud of the wall and runs 20 mm into it.
- The outside is the wall face with no room beside it: a room on the left means the sill is on the
  right. With no room on either side it is on the right face, the outside of a wall `rectWalls`
  draws; a window with a room on each side is internal and has no sill.
- Plans do not draw sills. They are in the IFC (see [IFC output](ifc.md#window-sills)) and so in the
  viewer and the 3D pictures.

### Recesses

A recess is a blind pocket in one face of a wall, such as an alcove or a niche. It is how a wall
keeps its real thickness and still has somewhere thinner, in place of modelling the thin part as a
thinner wall. It is placed like an opening, in the storey's `recesses`:

```ts
// The living room's alcove in the end wall's inner (north) face, from the front wall to the breast.
recess("recess-alcove-front", end, "north", alongWall(end, frontIn), {
  width: sub(livingBreast.front, frontIn),
  depth: mm(200),
  height: wallH,
});
```

- `face` is `left` or `right`, looking from wall start to end, as for door swings. `recess()` takes a
  compass face, as `face()` does, and works out which: it throws for a face the wall does not have
  and for a wall that is not axis-aligned.
- `offsetAlongWall` and `width` run along the wall from its start, and `sillHeight` and `height` up
  from the storey floor, as for an opening. `alongWall(wall, at)` is the distance from a wall's start
  to plan coordinate `at`, in either direction, for where a recess begins; `centredOn()` is the same
  for the middle of something.
- `depth` is how far in from the face, and must be less than the wall's thickness. A hole right
  through a wall is an opening.
- A recess must fit the wall like an opening: within its length and below its top edge. Two recesses
  in one face may touch but not overlap, and a recess may not overlap a door or window on its wall,
  along the wall and in height. Recesses in opposite faces may overlap.
- In IFC it is an `IfcOpeningElement` `RECESS` voiding the wall, with nothing filling it. On the plan
  a recess the 1200 mm cut passes through steps the wall's fill back; one it misses is a dashed
  outline over the wall.
- A viewer builds no mesh for an unfilled opening, so a recess cannot be picked or coloured on its
  own: it is seen as a pocket in its wall, and a revision that changes one shows its wall as changed.
- Recess edges are not constraint points yet. Constrain the wall or the elements that bound it
  instead, such as the breast beside an alcove.

Elmstead's end walls are an example: on every storey the end wall is as thick as the front wall, 450 mm,
and the living room's two alcoves, with the dining room's above them, are 200 mm recesses in its inner
face, either side of the chimney breast. The chimney breasts are 150 mm walls standing out from that
face. The alcove depth is derived, not measured: with the breast's front face, it is what keeps the
rooms where the owner's measurements put them (`models/elmstead/shared.ts`).

### Components

A component is a door or window design: "internal door", "sash window". Each opening says which
one it is with `componentId`, so a design is described once and shared, and IFC tools see the
doors and windows as instances of one type.

- The component is the design: how it is built. That is its name, a frame for doors and windows,
  glazing for windows and doors, and a material for doors. The internal four-panel leaf is still not
  part of a design: internal doors get it from the rooms either side of the wall (below).
- The opening holds its size and where it is: width, height, wall, offset, sill height, swing. One
  design comes in many sizes, as windows in an old house do. IFC does the same (`IfcWindow` carries
  its own overall width and height).
- So a component is worth having whenever two openings are built the same way, whatever their
  sizes; a one-off design is a component used once.
- `build` checks that each `componentId` exists and is the right kind (`src/backend/checks/components.ts`),
  and stops before writing anything if not.
- Ids: `door-type-…` and `window-type-…`.

#### Frames and glazing bars

A door component's `frame` divides every door of that design into a frame (jambs and a head, but
no sill) and the leaf inside it:

```ts
// A 1 m opening with a 50 mm frame leaves a 900 mm leaf.
doorComponent("door-type-front", "Front door", { frame: { width: mm(50) } });
```

The opening stays the same size and the leaf shrinks; the two jambs and the head tile the
opening. On the plan the leaf and its swing arc are inset by the frame, and in IFC the frame is
three 70 mm deep white pieces around a 50 mm leaf. `build` checks that the frame leaves room for
a leaf.

Door panels are still not part of a door component. A door with a room on both sides of its wall is
internal, and the 3D output draws its leaf as a four-panel door whatever its design; external doors
and doors with no room beside them stay plain. There is nothing to set for those, and the plan is
unchanged. A design with `glazing` takes precedence over that rule — see below.
[IFC: Internal doors](ifc.md#internal-doors) has the rule and the layout.

A door component's `glazing` divides its leaf into stiles and a head rail `railWidth` wide
(100 mm without it), a solid lower leaf up to `solidHeight`, and glass panes between bars:

```ts
// Three lights over a 900 mm solid lower leaf; the bars are 60 mm wide.
doorComponent("door-type-basement-front", "Basement front door", {
  glazing: { columns: [1, 1, 1], rows: [1], barWidth: mm(60), solidHeight: mm(900) },
});
```

- `columns` and `rows` are pane ratios as on a window: columns left to right, rows bottom to top.
  The ratios share out the glass area left after the bars, so one design fits doors of any size.
- `solidHeight` is the solid leaf below the glass, measured from the **leaf's bottom edge**, not the
  floor. It defaults to the rail width (`railWidth`, 100 mm without it), the bottom rail, so a fully
  glazed door omits it.
- `railWidth` is optional: the width of the two side stiles and the head rail, and of the default
  bottom rail when `solidHeight` is omitted. 100 mm (`RAIL_WIDTH`) without it.
- `rowColumns` is the window's per-row column ratios on the leaf's glass: one entry per row, so a
  row can carry its own split. On a sliding door it applies within each leaf.
- The stiles and head rail are `railWidth` wide, the bars `barWidth` wide, and all are
  50 mm deep; the panes are 20 mm deep (`INSET_PANEL_THICKNESS`), centred in the leaf so they are
  recessed 15 mm on each face. Panes use the `glazing` colour; the framing uses the design's framing
  colour (`door`, or `doorPvc` for a PVC door).
- `build` checks that the stiles, head rail, solid lower leaf and bars leave room for glass in every
  door of the design.
- The plan of a swinging door is still unchanged: it draws the leaf and its swing arc, not the
  glass. A sliding door draws its leaves in tracks instead ([Rendering](rendering.md)).

On a sliding door (`sliding: true` on the opening) the glazing's `columns` name the leaves: their
ratios share the leaf space with no bars between, and each leaf carries its own stiles, head rail,
solid lower leaf and glass grid (`rows` and `rowColumns` within it), abutting stile to stile. A
leaf too small for its glass leaves the whole door plain.

#### Door materials

A door component's `material` sets its leaf colour: `wood` (the default) or `pvc`. It is
presentation only: it changes no size, frame, glazing or panel.

```ts
// A PVC back door: off-white framing around the glass and the solid lower leaf.
doorComponent("door-type-back", "Glazed back door", {
  glazing: { columns: [1, 1], rows: [1], barWidth: mm(60), solidHeight: mm(900) },
  material: "pvc",
});
```

A wood door keeps the brown `door` framing and darker `doorPanel` panels; a PVC door uses the
off-white `doorPvc` framing and `doorPvcPanel` panels. The plan is unchanged: it draws the leaf and
its swing in ink. [IFC: Colours](ifc.md#colours) lists the entries.

#### Window frames and glazing bars

A window component's `frame` and `glazing` divide every window of that design into frame,
panes and bars:

```ts
// A 100 mm frame, then a bar half way up and three panes across in the ratio 1:2:1: six panes.
windowComponent("window-type-front", "Front window", {
  frame: { width: mm(100) },
  glazing: { columns: [1, 2, 1], rows: [1, 1], barWidth: mm(60) },
});
```

- The frame is the same width all round and lies inside the window's `width` and `height`: the
  opening stays the same size and the glass shrinks.
- `columns` are the pane widths left to right and `rows` the pane heights bottom to top, as
  ratios, so the design fits any size of window. The ratios share out what is left inside the
  frame after the bars.
- In IFC each pane is a glass panel, and the frame and bars are 70 mm deep white pieces standing
  proud of the glass (`src/shared/geometry/window.ts`). None of them overlap.
- On the plan, every frame or bar piece the cut passes through shows as a small block across the
  glazing lines: the jambs and the vertical bars.
- `build` checks that the frame and bars leave room for glass in every window of the design.
- **Default frame.** A window whose design has no `frame`, or that has no component at all, gets a
  50 mm frame (`DEFAULT_FRAME_WIDTH` in `src/shared/geometry/window.ts`). A design's own `frame` is
  used instead, and a window cannot be made frameless. A window under 100 mm wide or high fails
  the glass check even with no design.
- Openings without a `componentId` are still allowed.

```ts
const internalDoor = doorComponent("door-type-internal", "Internal door");
const sash = windowComponent("window-type-sash", "Sash window");

door("door-living", hallWest, offset, internalDoor, { width: mm(800), height: m(2.1) }, { hinge: "start", side: "left" });
window("window-kitchen", ext.north, offset, sash, { width: m(1.2), height: m(1.2), sillHeight: mm(900) });
window("window-landing", ext.north, offset, sash, { width: mm(900), height: m(1.2), sillHeight: mm(900) }); // same design, own size

defineBuilding({ ..., components: { doors: [internalDoor], windows: [sash] }, storeys: [...] });
```

## Stairs

A stair climbs from the storey that holds it to a storey above, named by `toStoreyId`. It may pass
over a storey between them only when that storey's slab or room floor is clear of the stair's plan
footprint: a floor beneath the stair is one it could land on, so it must be named. Its `segments`
run bottom to top, start with a flight or a winder, and never put two landings in a row. A flight is
centred on its start→end line, and a landing's outline must meet the end of the flight before it
and, when there is one, the start of the flight after it.

A stair normally ends with a flight. It may instead end with a **top landing** one riser below the
storey above: the last, implicit riser is the storey edge you step onto. The landing then has no
flight after it, so only the flight before it has to meet its outline.

A flight is a hollow waist by default: the stepped top over a tapered soffit. Set `solid: true` on a flight
for masonry steps filled straight down to its base, as the basement's external steps are. A top landing is
only as thick as its `thickness`, so give a landing over a solid flight the depth of its top above the
floor it stands on, or a void shows under it.

Nothing vertical is stored. The rise comes from the two storeys and the rest follows:

```text
total rise = toStorey.elevation − storey.elevation
riser      = total rise / (the sum of every flight's and winder's risers + 1 if a top landing ends the stair)
going      = a flight's plan run / (its risers − 1)
levels     = walk the segments: a flight or winder rises by risers × riser, a landing stays level
```

So a 3050 mm rise over two flights of 8 risers gives 190.625 mm risers, a half landing 1525 mm up,
and a top that lands exactly on the storey above. A stair whose last segment is a landing counts one
more riser: over 1950 mm with six flight risers and a top landing, the riser is 278.571 mm and the
landing sits one riser below the street. Move that storey and the whole stair follows. Derived
lengths are plain numbers rather than the branded integer `Mm`: rounding 190.625 to 191 would put
sixteen risers at 3056 mm, past the storey the stair climbs to.

The two-storey test fixture, [`tests/fixtures/two-storey/index.ts`](../tests/fixtures/two-storey/index.ts), is a worked half-turn stair:

```ts
const rise = m(3.05); // 3050 mm over 16 risers: 190.625 mm each

const firstFloor: Storey = { id: "storey-first", name: "First floor", elevation: rise, ... };

const lowerFlight = stairFlight("stair-flight-lower", pt(mm(2600), mm(1400)), pt(mm(4400), mm(1400)), { width: mm(800), risers: 8 });
const halfLanding = stairLanding("stair-landing-half", outline, { thickness: mm(150) });
const upperFlight = stairFlight("stair-flight-upper", pt(mm(4400), mm(2200)), pt(mm(2600), mm(2200)), { width: mm(800), risers: 8 });

const ground: Storey = {
  id: "storey-ground", elevation: mm(0), ...,
  stairs: [stair("stair-main", firstFloor, [lowerFlight, halfLanding, upperFlight])],
};
```

The two flights turn through 180°, so the IFC calls the stair `HALF_TURN_STAIR`. Its landing is an
ordinary polygon, so an irregular one — a rear hall wrapping around it, say — needs no special case.

### Winders

A **winder** is a fan of treads turning about a newel post, the corner stair of a terrace house. It
is a segment of its own, `kind: "winder"`, because a flight's treads are parallel and a landing is flat.

```ts
stairWinder("stair-winder-turn", [southWest, southEast, northEast, northWest], {
  pivot: southWest, // the newel: an outline point the treads fan out from
  entry: northWest, // the outline point beside the pivot where you step on; the other one is the exit
  risers: 3, // the treads too: one in each sector of the fan
});
```

- Its `outline` is the plan block, a convex polygon, usually a square corner of the stairwell. The
  fan turns through the outline's angle at the pivot, which is 90° for a square corner.
- The fan lines divide that angle into `risers` equal parts, and each runs from the pivot to where it
  leaves the outline. Tread k is one sector. An opening winder's tread k is k risers above the
  winder's base; a closing winder's tread k is k − 1 risers above it, so its first tread is the level
  the flight before it arrives at and its last is one riser below the storey above. Nothing else is
  stored: the fan lines, tread polygons and levels are derived, like a flight's going.
- A winder's risers count with the flights' in the riser height (see the formulas above). An opening
  winder owns the riser at its entry edge and between its treads, and the flight after it owns the
  riser at the winder's exit edge. A closing winder is reached by the flight before it over its entry
  edge, owns the risers between its treads and the final one at its exit edge onto the storey, so no
  riser is counted twice or left out.
- A winder is the **first or last segment** of a stair, or both. A first winder is followed by a
  flight, which starts on its exit edge, is no wider than it, and runs away from it. A last winder is
  preceded by a flight, which ends on its entry edge, is no wider than it, and runs into it; the
  winder's exit edge is the upper floor's edge. Winders in the middle of a stair, or after a landing,
  are not modelled.

[`tests/fixtures/winder-stair/index.ts`](../tests/fixtures/winder-stair/index.ts) is a worked example:
a 900 mm square winder of three risers against the east wall, then a flight of eight climbing south,
11 risers of 250 mm over 2750 mm. Its plan shows the fan lines at 30° and 60° from the entry edge.
The IFC writes the winder as an `IfcStairFlight` of type `WINDER` with one solid per tread, and the
stair is a `QUARTER_WINDING_STAIR`.

[`tests/fixtures/closing-winder/index.ts`](../tests/fixtures/closing-winder/index.ts) is the other
side: a 900 mm strip against the east wall, a bottom winder of three risers entered from the west, a
flight of four, and a top winder of three that turns west onto the first floor — 10 risers of 200 mm
over 2000 mm. Its closing winder's treads start at the flight's arrival level and its last is one
riser below the first floor, and the IFC calls the stair a `TWO_QUARTER_WINDING_STAIR`.

Not modelled yet: curved and spiral stairs, winders in the middle of a stair or after a landing,
headroom, and openings cut in an upper floor's slab (shape the slab's outline around the stairwell
instead).

## Railings

A railing is a straight run from `start` to `end`. `height` is the top of the rail above the
walking surface; `startBase` and `endBase` give that surface at each end, relative to the storey
floor. An omitted base is 0, so equal effective bases make a level guard and different ones make a
sloped handrail. Posts are derived at both ends and at centres no more than 160 mm apart.

An optional `mounting` is `free-standing` (the default when omitted) or `wall`. A wall-mounted
railing derives no posts: the rail is fixed to the wall beside it, and the model places its line
clear of that wall. Its IFC body is the rail alone. Brackets are not modelled, like other fixings.

```ts
const levelGuard = railing("railing-front", pt(mm(0), mm(0)), pt(m(3), mm(0)), { height: mm(900) });
const handrail = railing("railing-steps", pt(mm(0), mm(0)), pt(mm(900), mm(0)), {
  height: mm(900),
  startBase: mm(150),
  endBase: mm(600),
});
const wallHandrail = railing("railing-stair", pt(mm(0), mm(100)), pt(mm(900), mm(100)), {
  height: mm(900),
  startBase: mm(150),
  endBase: mm(600),
  mounting: "wall",
});
```

Nothing else vertical is stored: the rail follows the two bases and the writer, round-trip and
plan derive the rest. A level rail along the front at street level can continue a step railing
from the bottom of the steps, as `models/elmstead/street.ts` does.

## Beams

A beam is a straight structural member at any angle, in the storey's optional `beams` array. It
stores a plan `start` and `end`, the top face's heights `startTop` and `endTop` above the storey
floor, a horizontal `width` across the run and a `depth` square to the top face. The ends are plumb,
so the top face covers the whole plan run. A level beam has equal top heights; a sloped or rafter-like
one does not. The plan, IFC, round-trip and viewer derive every other dimension from these values.

```ts
const exposedBeam = beam("beam-living", pt(mm(0), mm(1500)), pt(m(4), mm(1500)), {
  startTop: mm(2400),
  endTop: mm(2400),
  width: mm(200),
  depth: mm(300),
});
```

A beam's plan run must not be zero, because its width would have no direction. The plan draws its
whole footprint, filled where the 1200 mm cut meets it and dashed where it is wholly overhead; the
viewer frames it and gives it the structural colour. It exports as `IfcBeam` (`BEAM`).

## Trusses

A collar truss is an A-shaped assembly in the storey's optional `trusses` array: two feet `start`
and `end`, a plan `apex` between them on the same line, the top chords' heights `baseTop` at the feet
and `apexTop` at the apex, and the collar's horizontal top face at `collarTop`. One `width` across the
truss's run and one `depth` square to each member's top face are shared by all three members. The
collar is derived between the points where the two chord top lines reach `collarTop`.

```ts
const roofTruss = truss("truss-attic", pt(mm(4000), mm(0)), pt(mm(4000), mm(6000)), pt(mm(4000), mm(3000)), {
  baseTop: mm(0),
  apexTop: mm(2200),
  collarTop: mm(1800),
  width: mm(150),
  depth: mm(200),
});
```

The checks require distinct feet, an apex on the start–end line within 1 mm and strictly between the
feet, `apexTop > baseTop`, and `baseTop + depth < collarTop < apexTop`. The three members may overlap
at their joints; no boolean union is performed. It exports as an `IfcElementAssembly` (`TRUSS`) of two
`RAFTER` top chords and one `COLLAR` member. The plan draws the three members, and the viewer and diff
treat the truss as one element. The example cottage's attic has a demo truss in its middle.

Only collar trusses are supported. King-post, queen-post, Fink, scissor and attic trusses, columns
and connections are not modelled yet, and no check compares a member with a roof it sits under.

## Gutters and downpipes

A gutter is a straight open channel in the storey's optional `gutters` array. It stores a plan
`start` and `end`, the height of its outside underside at each end above the storey floor
(`startBase`, `endBase`, so the difference is the fall), an outside `width` and `depth`, and the
`thickness` of its floor and two sides. It drains to its `end`, so `endBase` may not be above
`startBase`; a level gutter is fine. A downpipe is a vertical round tube in the storey's optional
`downpipes` array: a plan point `at`, the `top` and `bottom` heights above the storey floor, an
outside `diameter` and a wall `thickness`. Either height may be above or below the storey, so a
pipe can reach other storeys. Put it on the storey it ends on, usually the ground floor, so it shows
and hides with its foot.

```ts
const hole = doorway("hole-parapet", parapet, mm(10950), { width: mm(100), height: mm(80), sillHeight: mm(340) });
const eaves = gutter("gutter-front", pt(mm(1000), mm(260)), pt(mm(11000), mm(260)), {
  startBase: mm(380),
  endBase: mm(330),
  width: mm(120),
  depth: mm(100),
  thickness: mm(3),
  outletId: hole.id,
});
const pipe = downpipe("downpipe-front", pt(mm(11000), mm(-40)), {
  top: mm(3060),
  bottom: mm(0),
  diameter: mm(68),
  thickness: mm(2),
  outletId: hole.id,
});
```

The hole a gutter drains through needs no new type: it is a `doorway` with a `sillHeight`, an
opening with no door in it. `outletId` on a gutter or downpipe names that doorway. It is optional (a
hung gutter has no hole), but when it is given the checks require:

- a gutter's outlet is on its own storey, its `end` is within the hole's span along the wall and
  within one gutter `width` of the wall's body (so a gutter running along a parapet ends beside the
  wall, not in it), and the hole's sill is between the gutter's inside floor (`endBase + thickness`)
  and its top (`endBase + depth`);
- a downpipe's outlet may be on any storey, its centre is within the hole's span along the wall,
  clear of the wall and within one diameter of either face (the model has no outside face), and the
  hole's sill, in absolute elevation, is between the pipe's `bottom` and `top`.

The checks report each of these as an ERROR against the gutter or downpipe:

| Message                                  | Cause                                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `its outlet X does not exist`            | no opening has that id                                                                                       |
| `its outlet X is not a hole (a doorway)` | the opening is a window, a door with a leaf or a roof window                                                 |
| `its outlet X is not on its storey`      | a gutter names a hole on another storey                                                                      |
| `it does not reach its outlet X`         | the gutter's end is off the hole's span or too far from the wall, or the pipe's bottom and top miss the sill |
| `its outlet X is below its floor`        | the sill is below the gutter's inside floor at `end`                                                         |
| `its outlet X is above its top`          | the sill is above the gutter's top at `end`                                                                  |
| `it is not under its outlet X`           | the pipe's centre is off the hole's span, or more than one diameter from both wall faces                     |
| `it is not clear of its wall`            | the pipe stands inside the wall's body                                                                       |

A gutter also needs a plan run, a fall towards `end`, and walls that leave a channel; a downpipe needs a
`top` above its `bottom` and walls that leave a bore. They export as `IfcPipeSegment` (`GUTTER`,
`RIGIDSEGMENT`). The plan draws a gutter's footprint and a downpipe's circle, solid when any part is at
or below the 1200 mm cut and dashed when wholly above it, on the storey that owns it. The example
cottage has a gutter along each eave with a downpipe from its low end to the ground.

Not modelled yet: fittings (bends, offsets, hoppers, shoes), pipes that are not vertical, branches,
gutter sections other than a rectangular channel, ports and a drainage system, and any check that a
gutter sits inside a parapet or meets a roof plane (its heights are explicit).

## Chimneys

A chimney is one rectangular masonry stack in the storey's optional `chimneys` array. It stores a
plan `start` and `end`, a `thickness` across that run, which side of the run the body sits on
(`justification`, as for a wall), and `bottom` and `top` heights above the storey floor. The
footprint is the run by `thickness`; the body is that footprint extruded from `bottom` to `top`.

A stack may carry a `cap` and `pots`. The `cap` is a crown `projection` proud of the body on every
side and `thickness` deep, its upper face at `top`. `pots` is a whole `count` of plain cylinders of
`diameter` and `height`, evenly spaced along the run and standing on the cap (or on `top` when
there is no cap). Both are optional, and they are part of the one element: one id, one
`IfcChimney`, one colour.

Either height may be above or below the storey, so one stack can start inside the building and
finish above its roof. Put it on the storey that owns its top (usually the attic), so it shows and
hides with the roof; a stack that passes through other storeys is still one element on one storey.

```ts
const stack = chimney("chimney-end", pt(mm(1950), mm(0)), pt(mm(3150), mm(0)), {
  thickness: mm(600),
  bottom: mm(-200),
  top: mm(4460),
  justification: "left",
  cap: { projection: mm(75), thickness: mm(150) },
  pots: { count: 2, diameter: mm(200), height: mm(400) },
});
```

The checks report a stack with no plan run, a `top` at or below its `bottom`, a cap as deep as the
stack, or pots that do not fit along its run, as an ERROR against it. A chimney exports as
`IfcChimney`. The plan draws its footprint, solid when any part is at or below the 1200 mm cut and
dashed when wholly above it; the cap and pots are above the cut, so the plan leaves them out.

The stack and its top are plain solids: there is no corbel, plinth, flaunching or flue, and it does
not cut a hole in a roof plane. It also does not have to sit in a wall or pass through a roof; its
heights are explicit, as a gutter's and a beam's are. Elmstead's `chimney-end` on the attic storey
is provisional (its size, cap, pots and heights come from a photo), and becomes a constraint when
the owner measures it.

## Surrounds

A surround is a proud architrave band around a rectangle on one face of a wall, in the storey's
optional `surrounds` array: the painted band framing Elmstead's front door and fanlight. It stores
its wall (`wallId`), the face (`left` or `right`, looking from the wall's start towards its end),
the inner rectangle (`offsetAlongWall`, `width`, `sillHeight`, `height`), how far the band stands
out (`proud`) and the band's width (`bandWidth`). The band is a U of two jambs and a head when
`sillHeight` is 0 — a door at the floor has no threshold band — and a full ring otherwise. The
strips are part of the one element: one id, one `IfcCovering`, one colour.

The `surround()` helper takes the face in compass terms, as `recess()` does, and defaults
`sillHeight` to 0:

```ts
const architrave = surround("surround-front", front, "west", mm(150), {
  width: mm(1000),
  height: mm(2600),
  proud: mm(20),
  bandWidth: mm(200),
});
```

The checks report a surround whose wall is not on its storey, whose inner rectangle does not fit
the wall (the band itself may run past the wall's ends into an adjoining wall, as Elmstead's left
jamb dies into the party wall), whose face has a room beside it, or whose strips overlap an opening
or recess on that face — touching an opening's edge is the band framing it — as an ERROR against
it. A surround exports as one `IfcCovering` (MOLDING) covering its wall. The plan draws its strips,
solid at the 1200 mm cut and dashed above it. The band embeds 20 mm into the wall so no face is
coincident with the wall's and z-fights.

Elmstead's `surround-front` on the ground storey is provisional (the owner's "about 20 mm thick and
200 mm wide" from a photo, kept provisional by their choice), and becomes a constraint when the
owner measures it.

## Canopies

A canopy is a flat hood on one face of a wall, in the storey's optional `canopies` array: over a
door or window, like the painted hood on corbels above Elmstead's front door. It stores its wall
(`wallId`), the face (`left` or `right`, looking from the wall's start towards its end), the board's
run (`offsetAlongWall` and `width`), its underside height (`bottom`), how far it stands out
(`projection`) and the fascia board's depth (`depth`). Optional `corbels` carry the board on two
identical simple consoles, one inset from each end: `width` along the wall, `drop` below the
underside, `projection` out from the face (at most the board's) and `inset` from each end to the
near corbel edge. The corbels are part of the one element: one id, one `IfcCovering`, one colour.

The `canopy()` helper takes the face in compass terms, as `recess()` does, and works out the
schema's left or right from the wall's direction:

```ts
const hood = canopy("canopy-front", front, "west", mm(0), {
  width: mm(1500),
  bottom: mm(2650),
  projection: mm(250),
  depth: mm(200),
  corbels: { width: mm(120), drop: mm(450), projection: mm(200), inset: mm(40) },
});
```

The checks report a canopy whose wall is not on its storey, whose run does not fit the wall, whose
face has a room beside it (a hood faces outdoors), whose silhouette — the board's band and each
corbel's rectangle — overlaps an opening or recess on that face, whose board top is not below the
wall's top edge over its run, or whose corbels do not fit under the board or project past it, as an
ERROR against it. A canopy exports as one `IfcCovering` (ROOFING) covering its wall. The plan draws
the board's footprint, dashed because a hood sits above the 1200 mm cut. The board and the corbels
embed 20 mm into the wall so no face is coincident with the wall's and z-fights.

Elmstead's `canopy-front` on the ground storey is provisional (its dimensions estimated from the
owner's photo against the 1 m door), and becomes a constraint when the owner measures it.

## Furnishings

A furnishing is a piece of furniture or a sanitary fitting standing on a storey, in the storey's
optional `furnishings` array. It stores a `kind`, where it is and how it is turned, and nothing about
its shape: the plan, the 3D view and the IFC all derive that from the kind, so a chair has legs, a
seat and a back, and a bath has a rim round a recessed floor, rather than being a block.

| Kind           | IFC4                                                       | Default width × depth × height (mm) |
| -------------- | ---------------------------------------------------------- | ----------------------------------- |
| `bed`          | `IfcFurniture`, type `BED`                                 | 1400 × 2000 × 900                   |
| `chair`        | `IfcFurniture`, type `CHAIR`                               | 450 × 450 × 900                     |
| `desk`         | `IfcFurniture`, type `DESK`                                | 1400 × 700 × 750                    |
| `file-cabinet` | `IfcFurniture`, type `FILECABINET`                         | 450 × 600 × 1300                    |
| `shelf`        | `IfcFurniture`, type `SHELF`                               | 800 × 300 × 1800                    |
| `sofa`         | `IfcFurniture`, type `SOFA`                                | 2000 × 900 × 850                    |
| `table`        | `IfcFurniture`, type `TABLE`                               | 1500 × 800 × 750                    |
| `bath`         | `IfcSanitaryTerminal`, `BATH`                              | 1700 × 700 × 550                    |
| `shower`       | `IfcSanitaryTerminal`, `SHOWER` (the tray only, no screen) | 900 × 900 × 150                     |
| `sink`         | `IfcSanitaryTerminal`, `SINK`                              | 1200 × 600 × 900                    |
| `toilet`       | `IfcSanitaryTerminal`, `TOILETPAN`                         | 400 × 700 × 800                     |
| `wash-basin`   | `IfcSanitaryTerminal`, `WASHHANDBASIN`                     | 550 × 450 × 850                     |

The default sizes are typical household dimensions, not measurements of any building. Give `width`,
`depth` or `height` to override one; the parts scale with the size.

- `at` is the **centre of the footprint**, so rotation is about the item's own middle.
- Directions are in plan coordinates, as for walls and rooms (plan +y is the model's north, whatever
  the site's `northAngle`). At rotation 0, `width` runs along plan x, the front faces plan -y and the
  back, such as a bed's headboard or a toilet's cistern, faces plan +y.
- `rotation` is in degrees and turns the furnishing counter-clockwise about `at`, seen from above, so
  a bed's headboard faces plan -x at 90.
- `elevationOffset` lifts the base above the storey floor, for a wall shelf or a basin on a stand.
  An omitted offset stands it on the floor.
- A furnishing may not overlap the body of a wall on its storey; touching a wall face is fine, so a
  basin can stand against one. Furnishings may overlap each other (chairs tuck under tables), and
  nothing checks clearances.
- The plan and the 3D viewer label each furnishing with its `name` (or, with none, its kind) and its
  overall size in mm, for example `Sofa` over `2000 × 900 × 850`. A `name` is therefore a way to say
  what a crude shape is (`"Wall shelf"`); keep it short, since the label is drawn at the furnishing's
  centre and a long one runs past a small piece.

```ts
furnishing("sofa-living", "sofa", pt(mm(3000), mm(2000)), { rotation: deg(90) });
furnishing("shelf-study", "shelf", pt(mm(1200), mm(400)), { elevationOffset: mm(900), height: mm(600) });
```

Use a position derived from the walls' faces, as the furnished example revision does, so it follows
if a wall is thickened.

## Roofs

A roof is a storey element made of one or more flat planes. A roof plane states only what a builder
would: its plan `outline`, a level `eaves` line on its underside, that line's `eavesHeight` above the
storey floor, its `pitch` (0° up to, not including, 90°) and its `thickness`, measured square to the
slope. Every other height is derived (`src/shared/geometry/roof.ts`):

- The **underside** is the datum, because it is what bears on the walls: at `eavesHeight` along the
  eaves line, rising at `pitch` to the line's left (looking from `eaves.start` towards `eaves.end`,
  the same side convention as wall justification). A point a distance `d` to the left is at
  `eavesHeight + d × tan(pitch)`; an outline may overhang the eaves, where `d` is negative.
- The body rises **vertically** from the underside by `thickness / cos(pitch)`, so its edges are
  plumb and two planes that share an outline edge share a vertical face, meeting exactly at the top.
- A **ridge or hip** is an outline edge two planes of one roof share (the same two points). The
  checks require their undersides to meet along it, within 1 mm.

```ts
// A gable over a 9 m deep house: two planes rising from the eaves at x = 0 and x = 9000 to a
// ridge at x = 4500, 3.2 m above the floor. Derive the pitch so the planes meet the gables exactly.
const pitch = pitchFrom(mm(3200), mm(4500));
const common = { eavesHeight: mm(0), pitch, thickness: mm(200) };
const front = roofPlane(
  "roof-front",
  [pt(mm(0), mm(0)), pt(mm(4500), mm(0)), pt(mm(4500), mm(6000)), pt(mm(0), mm(6000))],
  {
    eaves: { start: pt(mm(0), mm(6000)), end: pt(mm(0), mm(0)) }, // rises to its left: towards +x
    ...common,
  },
);
const rear = roofPlane(
  "roof-rear",
  [pt(mm(4500), mm(0)), pt(mm(9000), mm(0)), pt(mm(9000), mm(6000)), pt(mm(4500), mm(6000))],
  {
    eaves: { start: pt(mm(9000), mm(0)), end: pt(mm(9000), mm(6000)) }, // rises towards −x
    ...common,
  },
);
const gable = roof("roof-main", [front, rear]);
// A flat roof is one plane at pitch 0: its underside is at eavesHeight everywhere.
const flat = roof("roof-outrigger", [
  roofPlane("roof-outrigger-plane", outline, {
    eaves: { start: a, end: b },
    eavesHeight: mm(2700),
    pitch: deg(0),
    thickness: mm(200),
  }),
]);
```

Put a roof on the storey it covers, in `roofs`, with heights relative to that storey's floor: the
attic for a main roof, the ground floor for a single-storey outrigger. Roofs lie above a storey
plan's cut, so plans don't draw them. In the viewer a roof appears once the Levels slider reaches above
its storey: the main roof on the **Roof** notch above the top floor, an outrigger's roof as soon as
the floor above it is shown. Snapshots open on the Roof notch, so they show the roof. The IFC is an `IfcRoof` aggregating one
`IfcSlab` `ROOF` per plane. `models/elmstead/attic/roof.ts` is a worked gable.

Not modelled yet: roof openings other than roof windows and dormers, curved roofs, and eaves, fascia and tile detail.
Gutters and downpipes are [their own elements](#gutters-and-downpipes).

### Roof windows

A roof window, such as a Velux, is an opening in the storey's `openings` with `kind: "roofWindow"`.
It names the roof plane it sits in by `roofPlaneId`, a plane of a roof on the same storey, instead of
a wall. Its position and size are measured **on the slope**, in the plane's own frame:

- `offsetAlongEaves`: from the eaves line's `start`, along the eaves, to the window's near edge;
- `offsetUpSlope`: from the eaves line, up the slope and measured on it, to the window's bottom edge;
- `width` along the eaves and `height` up the slope.

So a catalogue size goes in as it is: a Velux MK04 is 780 × 980. Heights and the plan footprint are
derived from the plane. A window `componentId` gives it a design (frame, glazing bars), as for a wall
window; a design only roof windows use becomes an `IfcWindowType` `SKYLIGHT`.

```ts
const velux = windowComponent("window-type-velux", "Roof window", { frame: { width: mm(60) } });
const bathroom = roofWindow("roof-window-bathroom", rear, { alongEaves: mm(1200), upSlope: mm(600) }, velux, {
  width: mm(780),
  height: mm(980),
});
```

The checks want it inside its plane at both faces: the underside, and the top surface, which sits
`thickness × tan(pitch)` further up the slope because the plane's edges are plumb, so a window close
to the downhill edge can fit the underside and still leave the top. Two roof windows on one plane
may not overlap. In the IFC the window cuts its plane square to the slope and fills the cut with an
`IfcWindow` `SKYLIGHT`, its frame flush with the roof's top surface. Plans don't draw it, and the
viewer shows it with its roof. Roof windows are not constraint points yet.

### Dormers

A dormer is a projecting structure on a sloping roof plane: a front wall standing on the storey
floor with a window, two cheeks, and its own shed or gabled roof. Its roof meets the host roof at
the back, so the dormer runs into the roof and its rear is open to the attic; there is no back wall.
A gabled roof runs on behind the opening until its ridge meets the host roof, so each side ends in
a valley. It lives in the
storey's `dormers` and names its host plane by `roofPlaneId`, a plane of a roof on the same storey.
Its place and size are measured **on the slope**, in the plane's frame:

- `offsetAlongEaves` and `offsetUpSlope`: from the eaves line's `start`, along the eaves and up the
  slope to the front wall's outer face **on the plane's top surface**;
- `width` across the eaves (the outside width) and `depth` up the slope, from the front face to the
  back face;
- `frontHeight`: the front eave above the host roof's top surface at the front face;
- `wallThickness`: the front, back and cheek walls' horizontal plan thickness;
- `roofThickness`: the dormer roof's thickness, square to its slope;
- `roof`: `{ kind: "shed" | "gabled", pitch }`;
- `window`: a centred window with `width`, `height`, `sillHeight` (above the host roof's top surface
  at the front face) and an optional `componentId`.

The front wall runs from the storey floor to its eave; the cheeks stand on the host roof and taper
out where the dormer meets it at the back. All parts are derived (`src/shared/geometry/dormer.ts`);
their ids extend the dormer's (`#front`, `#cheek-start`, `#cheek-end`, `#roof`, `#window`). The
host plane gets a `width` × `depth` opening with no filling, ending where the dormer roof meets the
host roof at the back.

```ts
const casement = windowComponent("window-type-casement", "Casement", { frame: { width: mm(60) } });
const rear = dormer(
  "dormer-rear",
  rearPlane,
  { alongEaves: mm(1200), upSlope: mm(1000) },
  {
    width: mm(1500),
    depth: mm(1980), // its gable eave meets a 45° host roof at the back
    frontHeight: mm(1400),
    wallThickness: mm(100),
    roofThickness: mm(150),
  },
  { kind: "shed", pitch: deg(15) },
  {
    width: mm(900),
    height: mm(1000),
    sillHeight: mm(300),
    component: casement,
  },
);
```

The checks want the opening inside its plane at both faces, the dormer roof's lowest back edge to
meet the host roof, a gabled ridge to meet the host roof inside its plane (below its ridge), the window inside the front wall's part above the host roof with room for glass,
and no overlap with other dormers or roof windows on the plane. `depth` is not free: a gabled
dormer meets the roof when `depth ≈ frontHeight / sin(hostPitch)`, and a shed dormer when
`depth ≈ frontHeight / (sin(hostPitch) − cos(hostPitch)·tan(dormerPitch))`. In the IFC a dormer is an `IfcBuildingElementProxy` aggregating
three `IfcWall`s, an `IfcSlab` `ROOF` and an `IfcWindow` `WINDOW`; every part carries the dormer's
`Tag`. A plan draws each dormer as an indication — its opening in the host roof, its front wall and
its window — so an attic plan shows where its dormers are. The viewer shows the dormer's walls and
window with the attic storey and its roof with the roof. Not constraint points yet.

## External works

External ground is a storey below the building's ground floor: give it a negative `elevation`, no
rooms, and a stair climbing to the ground storey. Front steps are then an ordinary stair. Set the
building's [`groundLevel`](#coordinates) to that storey's elevation, so the IFC and the plans know
where the ground is. The IFC then holds a derived ground, a flat slab at that level with a hole where
the building stands and over a sunken area, which every IFC viewer shows and this viewer draws as its
**Ground**. Elmstead's street level is exactly this: a storey of its own, with its steps and railings
and no slab. A sunken outdoor level is another: Elmstead's rear garden is a storey 1.2 m below the
ground floor, with a `material: "grass"` slab and no walls, so its plan is drawn at its own
elevation and the steps from the patio have a storey to climb to. A stair in a storey below the
ground level also cuts the ground over its plan, so Elmstead's garden steps stand in an open well
rather than under a ground lid.

The ground needs no slab for that. Add one, with `material: "ground"`, only when the ground is
something more to model, such as paving: at or above the ground level it is drawn as well as the
derived ground and does not cut a hole in it. A ground slab below the ground level is a sunken area
and is cut out, so it shows through the ground.

```ts
const streetLevel: Storey = {
  id: "storey-street",
  name: "Street level",
  elevation: mm(-450),
  walls: [],
  openings: [],
  slabs: [],
  rooms: [],
  stairs: [
    stair("stair-front", ground, [stairFlight("stair-flight-front", bottom, top, { width: m(1.2), risers: 3 })]),
  ],
};
```

The stair derives its rise and risers from the two storeys, so the steps follow if the street level
changes. If you do add a ground slab, keep it a few metres beyond the building — and outside the
footprint when a basement is planned, because it cannot extend underneath. Walls start at their
storey's floor, so the wall base needs a basement storey (as elmstead has) or a plinth to close the
face below it. Snapshots frame on everything shown, and a site-wide slab shrinks the house in the
picture.

## Context models

A model can stand beside another, such as an end terrace beside the house it is attached to. The
neighbour is a model of its own, in its own folder (Elmstead's are in `models/elmstead/context/`: `02-Sevenoaks`, "No 2 -
Sevenoaks", `03-Sutherlands`, `04` and `05-BayHouse`, `trafalgar-road`, `trafalgar-road-west` and `trafalgar-road-east`, the plain two-storey terrace across Trafalgar Road from Elmstead's end wall (7.5 m from it, with no doors or windows, an 800 mm pavement along its front, a flat-roofed extension of varying kinds at the rear of most houses and a 20 m garden behind each), built by `context/trafalgar-terrace.ts`: the middle run is solid, running 3 houses before Elmstead's front line to 3 past the street behind's, and the other two carry it on 20 m each way, each with a `fade` (one reference fades along one line, so each end is a model of its own); `picton-opposite` and `picton-opposite-far`, the terrace across Picton Road facing Elmstead's (its first five houses, solid, and a faded run, built by `context/picton-opposite.ts`: described with the groups below); `culver-opposite` and `culver-opposite-far`, the plain terrace across Culver Park from its houses (built by `context/culver-opposite.ts`: described with the groups below); and the street's paving, which is not a house, in two models cut from one outline (`context/street-pavement.ts`) at the garden's rear wall: `pavement-picton-road`, along the terrace's front, round Elmstead's corner and back along its end wall and the garden's boundary, and `pavement-culver-park`, the rest, on beside the street behind's plot and along its front; both are placed at Elmstead's own origin and drawn from Elmstead's own measurements; and `01-culver-park` to `05-culver-park`, the houses of Culver Park, the street behind, built by `context/back-street.ts`: the first on a plot that continues Elmstead's garden taper, the rest the same house copied onto a straight plot one terrace frontage wide, behind Nos 2 to 5, each given the extensions and shed the owner's photo shows, with a 3 m party fence between each pair; all placed at Elmstead's origin), and the model that has it as a neighbour refers to it by output name in `context`. Elmstead puts them in four [groups](#context-models), one for each street (the third and fourth are described below): **Picton Road** (Nos 2 to 6 and the pavement beside the plots that front it: the terrace's front, round Elmstead's corner and along its end wall and the garden's boundary as far as the garden's rear wall) and **Culver Park** (its houses, 1 to 6, and the rest of the pavement, from the garden's rear wall on beside their plots and along their front):

```ts
context: [contextModel("context-neighbour", "No 2 - Sevenoaks", "02-Sevenoaks", { at: pt(mm(0), coreD), rotation: deg(0) })],
```

`at` is where the neighbour's own plan origin stands in this model's plan, `rotation` turns it
counter-clockwise about that point, and `elevation` (0 when omitted) raises its datum. The reference
is context only: it is outside every storey, no check, measure or constraint reads it, and a
[revision](#revisions) cannot edit it, because it is not this model's.

A reference may also `fade`: two plan points, `from` and `to`, in this model's plan (the same coordinates as `at`).
The model it names is drawn as solid as any context at `from`, and its opacity falls smoothly to nothing at `to`
(measured along that line, eased at both ends), with nothing drawn beyond. It shows that a terrace carries on past
the last house modelled, and is the one way a context model ends without a hard edge:

```ts
contextModel("context-next-house", "Next house", "06-next-house", {
  at: pt(mm(0), nextY),
  rotation: deg(0),
  fade: { from: pt(mm(0), nextY), to: pt(mm(0), add(nextY, houseDepth)) },
}),
```

`from` and `to` must differ. A fading model casts no sun shadow, and leaves the ground whole: no hole, since a hole would be
left standing in the open where the house has faded away, and nothing for the infill to fill. The ground still reaches far
enough to cover it. A fade that says `cutGround: true` cuts the ground for its model as for any context model instead; the hole
does not fade, so use it for a model with a basement or a lightwell that ground must not cover. The plan drawing ignores a
`fade`: it draws context only 2 m beyond the building, and a fade is for the distant street the viewer shows.

A model with several can **group** them, so the viewer can show and hide each group on its own (a checkbox for each under the
**Context** switch, and `?contextOff=<group identifier>` in the URL). Give each reference the same `group` name as the others it
belongs with:

```ts
context: [
  contextModel("context-neighbour", "No 2 - Sevenoaks", "02-Sevenoaks", { at: pt(mm(0), coreD), group: "Picton Road" }),
  contextModel("context-back-street-1", "1 Culver Park", "01-culver-park", { at: pt(mm(0), mm(0)), group: "Culver Park" }),
],
```

A group's identifier is its name in lower case with each run of characters that are not letters or digits made one `-`
(`culver-park`), and a name needs at least one letter or digit (the checks refuse one without; the exported JSON Schema only says it is not blank, because a validator that does not use the unicode flag cannot read a letter pattern). A reference with no `group` is in the group `Other`. Two names with one
identifier, such as `Culver Park` and `culver-park`, are an ERROR. A model with one group, or none, shows no checkboxes, and
grouping changes nothing in the plans or the 3D snapshots, which draw every group. Group a pavement, a wall or a fence that runs beside a plot with the street that plot fronts, and cut it where the plot ends (Elmstead's pavement, at its garden's rear wall): what runs on past it, beside another street's plots, is the next street's. Elmstead's Trafalgar Road terrace is a third group of its own, `Trafalgar Road`. The terrace across Picton Road from Elmstead's (`picton-opposite` and `picton-opposite-far`, built by `context/picton-opposite.ts`) is a fourth, `Picton Road (Opposite)`: its first five houses, each with a 2 m front yard behind a low wall and a two-storey bay (owner), 7 m of road across from Elmstead's pavement, with a faded run that carries it on, and gardens behind that are 5 m deep behind the first house and 10 m behind the fifth (owner: the rear boundary is at an angle to the road), and a gabled extension at the rear of each house (owner), two thirds of its width, against its east party wall with its gable at the back, running back 80% of the garden's depth (owner), so it gets deeper along the terrace, and a 2.2 m wall (owner) across the foot of every garden, along that angled boundary. Trafalgar Road's gardens have the same 2.2 m wall across the foot of each. A run is built in its own frame, x along the road and y away from it, and placed turned a quarter turn. The terrace across Culver Park from its houses (`culver-opposite` and `culver-opposite-far`, built by `context/culver-opposite.ts`) is in the `Culver Park` group (owner): very plain houses like Trafalgar Road's, with no doors, windows or bays but a gabled extension at the rear of each (owner: two thirds of the house's width, 6 m deep, as across Picton Road, against its west party wall), a 2.2 m wall (owner) along the back of every garden and along the side of the end garden, with a 3.5 m gate gap in it (owner), 5 m of road (owner) across from Culver Park's pavement, which is 800 mm wide (owner), as the far one is, as long as Nos 1 to 5 with a faded run that carries it on, its first house cut by the garden's boundary carried on so Trafalgar Road keeps its width (owner), and gardens behind that are 17 m deep behind the first house, 10 m behind the fifth and 8 m behind the eighth (owner: the rear boundary is at an angle to the street).

The terrace carries on past No 5, and Elmstead says so with `06-next-house`, a plain placeholder for No 6 (the terrace's outline and roof with no openings, and a plain lawn behind it so No 5's garden carries on and fades with it), and `06-pavement-picton-road`, the pavement carried on along its front, both with a `fade` over one frontage so they dissolve to nothing rather than ending at a party wall; the street behind does the same with `06-culver-park`, house 5 again on the next plot, and its pavement in `06-pavement-culver-park`. Each is in the group of its street (Picton Road for No 6 and its pavement, Culver Park for 6 Culver Park and its pavement), which is why the pavement carried on is two models and not one. A terrace has more than one: Elmstead also refers to `03-Sutherlands`, "No 3 - Sutherlands", placed one frontage further
along, `04`, "No 4", one further again, and `05-BayHouse`, "No 5 - Bay House", one more. A model that only one other model uses can live in that model's folder, as these do: a folder with an `index.ts`
under `models/` is a model whatever its depth, named by its folder, and `build models/elmstead/context/02-Sevenoaks` builds it
alone. The houses on a terrace are alike, so they share one builder, `terraceHouse` in
`models/elmstead/context/picton-road-terrace.ts` (a file, so not a model), and each house's folder only says what is its own: a name, an id slug, and one choice for each feature the houses differ in.
The features are modules in `models/elmstead/context/terrace/`, each taking only the options that apply to it: the `extension`
(none, Sevenoaks's full-width one at basement level, or a split-level one of Elmstead's kind that is sloped (No 4's) or
flat-roofed (No 5's), which sizes it and sets where the patio ends), the `dormers` (boxes or gables, with a Velux), and the
`garden` (the sunken patio, rear wall and a shed). Its `houseDepth`
is the frontage a house takes along the street, so a house is placed at the sum of the frontages before it.

`build` and `all` build the referenced models first, and report a missing model, a revision (`model@rev`
is not supported yet) or a reference back to a model already being built as an ERROR. The neighbour
builds to an IFC of its own; this model's IFC only gains a hole in its [ground](ifc.md#ground-level) where the
neighbour stands, so a basement or a sunken patio is seen from above, and a second piece of ground that
fills the hole, which the viewer shows only while **Context** is off.

A neighbour is as detailed as the model needs: it can have the same elements as any model. Take its
measurements from the owner, and until then mark what is a guess in its header comment, as
`02-Sevenoaks` does. Where it shares something with this model, such as a party chimney or a
parapet return, it may stand over the line; the model that owns the thing draws it.

## Street names

A model may name its streets so the plan drawings and the 3D viewer can draw each name on its
carriageway, like a site plan. Add an optional top-level `streets` array; each entry is one straight
carriageway run:

```ts
import { street } from "../../src/backend/model/index.js";

streets: [street("street-picton-road", "Picton Road", pt(mm(-5700), mm(0)), pt(mm(-5700), mm(8425)), mm(7000))],
```

`from` and `to` are the centreline ends of the run where the name may be drawn, in plan
millimetres; an optional sixth argument `bend` adds one bend point between them, so the name
follows the segment through the middle of the run's length. `width` is the kerb-to-kerb carriageway
width. The run need not be the whole street, only a stretch long enough for the name: the checks
report an ERROR if the name does not fit its run at its letter height, 0.55 of the road width
(capitals about 40 % of the width). Streets are annotations, not elements: they are outside
every storey, take no part in the IFC, measures, constraints or revisions, and a revision inherits
its base model's streets.

The plan draws a street's name on every storey when the carriageway comes within 2 m of the model's
plan extent, centred on the middle of its run along the carriageway centreline, and grows the sheet to hold the text without changing the
overall dimensions. The 3D viewer and snapshots draw every street's name flat on the ground, along
the road, and frame the names within that 2 m band; `?streets=0` hides them. A street farther than
the band (such as Culver Park, 25 m behind Elmstead's garden) is not on the plans or the default 3D
frame, but is in the scene when zoomed out.

## Half-landing storeys

A half landing is normally a landing segment inside one stair, as in the worked half-turn stair
above. Nothing can stand on a landing segment, though, and walls always start at their storey's
floor. When walls or windows belong at the landing's level, make the half landing a storey of its
own. The usual case is a split-level rear extension whose floors are the stair's half landings.

A half-landing storey sits between the two floors. It has the landing as its slab, no rooms, and
the walls and openings at its level. The stair splits at it: one stair climbs from the floor below
to the landing, and another climbs on from the landing to the floor above. The model checks do not
let a stair pass over a storey whose floor lies beneath it, so a stair can't run past the landing
storey anyway.

Put the landing at the lower flight's share of the rise, so both flights keep the same riser.
Elevations are whole millimetres, so round it; the two risers then differ by a fraction of a
millimetre.

```ts
const rise = sub(firstFloor.elevation, ground.elevation); // 3100 mm, over 9 + 8 risers
const halfLanding: Storey = {
  id: "storey-half-landing",
  name: "Half landing",
  elevation: add(ground.elevation, mm(Math.round((rise * 9) / 17))), // 1641 mm
  walls: [
    wall("wall-extension-east-half", pt(m(10.425), m(5.9)), pt(m(10.425), m(8.075)), {
      thickness: mm(175),
      height: mm(2909),
      justification: "left",
    }),
  ],
  openings: [],
  slabs: [
    {
      id: "slab-half-landing",
      name: "Half landing",
      outline: landingOutline,
      thickness: mm(150),
      elevationOffset: mm(0),
    },
  ],
  rooms: [],
  stairs: [stair("stair-upper", firstFloor, [upperFlight])], // 8 risers
};
// on the ground storey: stairs: [stair("stair-lower", halfLanding, [lowerFlight])], // 9 risers
```

Stack split-level walls the way floors stack: each landing's walls rise to the next landing up (or
the roof), and the floor below keeps only the part under the first landing. Don't also carry slab
strips over those walls at the main floors' levels, because the walls now run straight past them.
A half-landing plan shows only its own walls, not the walls of the floors either side that its cut
passes through.

Keep the landing segment whenever nothing stands on the landing. It exports as one `IfcStair` of
type `HALF_TURN_STAIR`, where a half-landing storey gives two `STRAIGHT_RUN_STAIR`s and a slab.
`models/elmstead/` has both half landings as storeys (`ground/stair.ts`, `first/stair.ts`), with the
extension's walls in `extension.ts`.

## Helpers

All of these are exported from `src/backend/model/index.ts`, the model API, with the schema's types
and the units. They only build plain values, so a model can always write the JSON shape out
directly instead. A model file imports from `src/` only the model API, and a constraints file also
`src/backend/constraints/index.ts`; `tests/model-imports.test.ts` fails on any other import. If a
model needs something from `src/` that the API does not export, ask before adding it: exporting it
is a change to the pipeline, not to the model.

| Helper                                                                                                                             | What it does                                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `defineBuilding(b)`                                                                                                                | fills in `schemaVersion` and type-checks the whole model                                                                                          |
| `pt(x, y)`                                                                                                                         | a plan point                                                                                                                                      |
| `wall(id, start, end, { thickness, height, justification?, name? })`                                                               | a wall, `centre`-justified by default                                                                                                             |
| `rectWalls(prefix, origin, width, depth, { thickness, height, covering? })`                                                        | four external walls `<prefix>-south/east/north/west` whose outer faces form the rectangle                                                         |
| `face(wall, "north" \| "south" \| "east" \| "west")`                                                                               | the coordinate of one face of an axis-aligned wall                                                                                                |
| `rectRoom(id, name, { west, east, south, north })`                                                                                 | a rectangular room outline                                                                                                                        |
| `centredOn(wall, at, width)`                                                                                                       | the `offsetAlongWall` that centres an opening of `width` on plan coordinate `at`                                                                  |
| `doorComponent(id, name, { frame? })`, `windowComponent(id, name, { frame?, glazing? })`                                           | a door or window design for `components`                                                                                                          |
| `door(id, wall, offset, component?, { width, height }, swing?)`                                                                    | a door, with `sillHeight` 0, linked to the component if given one; `swing` is `{ opensInto, hingeAt }` or the schema's form                       |
| `swing(wall, { opensInto, hingeAt })`                                                                                              | the schema's `{ hinge, side }` for a door that opens into a compass side of `wall`, hinged at a compass end                                       |
| `wallLength(wall)`                                                                                                                 | a wall's length, in whole mm rounded down                                                                                                         |
| `recess(id, wall, "north" \| "south" \| "east" \| "west", offset, { width, depth, height, sillHeight?, name? })`                   | a blind recess in one face of an axis-aligned wall, with the sill on the floor by default                                                         |
| `alongWall(wall, at)`                                                                                                              | the distance along an axis-aligned wall from its start to plan coordinate `at`, in either direction                                               |
| `doorway(id, wall, offset, { width, height, sillHeight? })`                                                                        | a plain doorway: no leaf, frame or swing; a `sillHeight` raises it into a hole above the floor                                                    |
| `window(id, wall, offset, component?, { width, height, sillHeight, externalSill?, arch? }, reveal?)`                               | a window, linked to the component if given one, with splayed jambs if given a reveal (`face` a compass side)                                      |
| `slab(id, outline, { thickness, elevationOffset?, name?, material? })`                                                             | a floor slab, its top on the storey floor unless `elevationOffset` is given                                                                       |
| `street(id, name, from, to, width)`                                                                                                | a straight street-name run and its carriageway width                                                                                              |
| `faceCrossing(wall, "left" \| "right", "x" \| "y", at)`                                                                            | where a face of a wall at any angle crosses the line x = `at` or y = `at`: room corners against diagonal walls                                    |
| `stairFlight(id, start, end, { width, risers })`                                                                                   | a straight flight of steps, for `stair()`                                                                                                         |
| `stairLanding(id, outline, { thickness })`                                                                                         | a flat platform between flights, for `stair()`                                                                                                    |
| `stairWinder(id, outline, { pivot, entry, risers })`                                                                               | a fan of winder treads turning about `pivot`, for `stair()`; recorded as given, the checks test the points                                        |
| `stair(id, toStorey, segments, { name? })`                                                                                         | a stair to `toStorey` (the storey or its id), recorded as `toStoreyId`; segments run bottom to top                                                |
| `furnishing(id, kind, at, { name?, rotation?, elevationOffset?, width?, depth?, height? })`                                        | a furnishing centred on `at`; options are recorded as given and an omitted size is the kind's default                                             |
| `railing(id, start, end, { height, startBase?, endBase?, mounting? })`                                                             | a straight guard or handrail; bases are recorded as given and an omitted base means 0; `mounting: "wall"` records a wall-fixed rail with no posts |
| `beam(id, start, end, { startTop, endTop, width, depth, name? })`                                                                  | a straight structural member; the top face is the datum and the ends are plumb                                                                    |
| `truss(id, start, end, apex, { baseTop, apexTop, collarTop, width, depth, name? })`                                                | an A-shaped collar truss; its two chords and collar are derived                                                                                   |
| `gutter(id, start, end, { startBase, endBase, width, depth, thickness, outletId?, name? })`                                        | an open gutter draining to `end`; `outletId` names the doorway it drains through                                                                  |
| `downpipe(id, at, { top, bottom, diameter, thickness, outletId?, name? })`                                                         | a vertical downpipe; either height may lie beyond its storey; `outletId` names the doorway it collects from                                       |
| `chimney(id, start, end, { thickness, bottom, top, justification, name?, cap?, pots? })`                                           | a rectangular stack from `bottom` to `top` above the storey floor, on the justified side of its run, with an optional cap and pots                |
| `roofPlane(id, outline, { eaves, eavesHeight, pitch, thickness })`                                                                 | one sloping plane of a roof; its underside is the datum, rising to the eaves line's left; computes no heights                                     |
| `roof(id, planes, { name? })`                                                                                                      | a roof of one or more planes                                                                                                                      |
| `roofWindow(id, plane, { alongEaves, upSlope }, component \| undefined, { width, height }, { name? })`                             | a roof window in `plane`, placed and sized on the slope; computes no heights                                                                      |
| `dormer(id, plane, { alongEaves, upSlope }, { width, depth, frontHeight, wallThickness, roofThickness }, roof, window, { name? })` | a dormer on `plane`, placed and sized on the slope; computes no heights or parts                                                                  |
| `pitchFrom(rise, run)`                                                                                                             | the pitch, in degrees, of a slope rising `rise` over a plan run                                                                                   |
| `slopeLength(planRun, pitch)`, `riseOver(planRun, pitch)`, `runFor(rise, pitch)`                                                   | the length on the slope of a plan run, the rise over it, and the plan run for a rise; exact, for you to round                                     |
| `undersideAt(plane, at)`, `topAt(plane, at)`                                                                                       | a built plane's underside and top above the storey floor at a plan point, rounded down to the mm                                                  |

Write roof trigonometry with the slope helpers, not `Math.tan` and `Math.PI / 180`. They return exact
millimetres because a model usually combines several before rounding once: a roof window centred up
the slope between two plan positions is
`mm(Math.round((slopeLength(a, pitch) + slopeLength(b, pitch)) / 2 - size.height / 2))`.

For revisions, `revise` and its edits, and the lookups `storeyOf`, `wallOf`, `roomOf`, `slabOf`,
`openingOf`, `doorOf`, `windowOf` and `furnishingOf`, see [Revisions](#revisions).

### Make dimensions follow each other

The example cottage derives its geometry rather than hard-coding coordinates:

- Room outlines come from `face()` of the walls around them, so changing a wall's thickness
  resizes its rooms.
- Windows are positioned with `centredOn(wall, middleOfRoom, windowW)`, so they stay centred when
  the room or the window width changes.
- Shared sizes are named once at the top of the file (`extWallT`, `windowW`, `intDoor`, and so
  on).

For example, changing `extWallT` from 200 to 300 thickens every external wall, shrinks every room
and keeps every window centred. The JSON diff is about 40 lines.

## Constraints

The [record-model-constraints](../.agents/skills/record-model-constraints/SKILL.md) skill is the short
version of this section.

A constraint records an immovable, real measurement, such as "the living-room window starts 1175 mm
from the inside corner". Its job is to stop that measurement being broken by accident, above all
when other dimensions change: widen a room, thicken a wall or move a partition, and a window that
was measured on site can drift without anything looking wrong. Every `check`, `build`, `render` and
`all` measures the model's constraints. If one is broken, the command writes nothing and exits 1:

```
constr  models/examples/example-cottage/constraints.ts: 5 of 6 met
ERROR   living-corner-to-window: is 1200 mm, should be 1175 ±10 mm (room-living)
```

**When a constraint fails, fix the model, not the constraint.** **Ask the user before changing,
loosening, replacing or removing an existing constraint**, in a model or in a revision, and say
which one and why; that includes a new measurement that disagrees with a recorded one. Add a
constraint only for a measurement the user gives, and say where it came from in its `note`. Don't
record positions traced from a drawing as constraints.

The **Show Constraints** switch (off by default) shows each constraint in red at the midpoint of its
measured span, labelled with its id and required distance, with a thick red dotted line along the
span. `build` resolves the points into `out/<name>.constraints.json` for the viewer; that file is
generated, so don't edit it.

### Where they live

Constraints sit beside the model, not in it, and never reach `building.json` or the IFC:

- a folder model: `constraints.ts` in its folder, e.g. `models/elmstead/constraints.ts`;
- a single-file model: `<name>.constraints.ts` beside it;
- a revision: its base's, unless it revises them (see [Revisions](#a-revisions-constraints)).

The file default-exports groups of constraints, each for one storey or one room. A model without
a constraints file has no constraints, and the commands print no `constr` line.

```ts
import { corner, defineConstraints, inRoom, jamb, mm, roomCorner } from "../../src/backend/constraints/index.js";

export default defineConstraints([
  inRoom("room-living", [
    {
      id: "living-corner-to-window",
      note: "Inside south-west corner to the window's west jamb, along the front wall",
      from: corner({ wall: "wall-west", face: "east" }, { wall: "wall-south", face: "north" }),
      to: jamb("window-living", "start", "left"),
      measure: { along: "wall-south" },
      distance: mm(1175),
    },
    {
      id: "living-width",
      from: roomCorner("south-west"),
      to: roomCorner("north-east"),
      measure: "x",
      distance: mm(3550),
    },
  ]),
]);
```

[`models/examples/example-cottage/constraints.ts`](../models/examples/example-cottage/constraints.ts) uses every
kind of point and measure.

### Points

Points are named from model ids, never coordinates, so they move with the model. A point that
names an id the model no longer has is an ERROR, so renaming an element shows up straight away.

| Helper                                               | The point                                                                                                          |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `corner({ wall, face }, { wall, face })`             | where the lines of two wall faces cross: an inside or outside corner                                               |
| `wallEnd(wall, "start" \| "end", face?)`             | one end of a wall, on its start→end line or on `face`                                                              |
| `jamb(opening, "start" \| "end" \| "centre", face?)` | an opening's jamb nearest the wall start, its far jamb, or half way between, on the wall line or on `face`         |
| `roomCorner(room?, "south-west" \| … \| n)`          | the room outline vertex furthest in that direction, or vertex `n` from 0. Inside `inRoom` the room can be left out |

Each helper takes an id or the model object (e.g. a `Wall` imported from the model's modules).

A **face** is `left` or `right`, looking from the wall's start to its end, or a compass side
(`north`, `south`, `east`, `west`) of a wall running along plan x or y. Diagonal walls only have
`left` and `right`.

On the face a window's [reveal](#splayed-reveals) splays to, its `start` and `end` jambs are where
the reveal meets that face, as a tape in the room finds them: a 1200 mm window splayed 45° in a
400 mm wall measures 1600 mm jamb to jamb on its splayed face and 1200 mm on the other. Its
`centre`, and jambs on the wall line, do not move.

Prefer wall-face corners to room corners for anything structural: room outlines are themselves
drawn from wall faces, and a vertex number changes when an outline gains a point.

### Measures and tolerance

| `measure`           | The distance                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ |
| `"straight"`        | straight-line distance                                                               |
| `"x"`, `"y"`        | difference in plan x or y                                                            |
| `{ along: wallId }` | the distance projected onto that wall's direction, as a tape along the wall reads it |

Distances are unsigned and measured in plan only; heights can't be constrained yet. The measured
distance is rounded to the nearest mm, and the constraint is met when that is within `tolerance`
of `distance`. The tolerance defaults to 10 mm.

Every point, and the wall measured along, must be on the group's storey (for a room group, the
room's storey).

## Revisions

The [propose-a-model-revision](../.agents/skills/propose-a-model-revision/SKILL.md) skill is the order
of work for writing one.

A revision is a named variant of a folder model, such as a proposed extension or alteration. It is
written as a list of edits that are applied to a copy of the base model (the base is never changed),
so a correction made in the base, to the building as it is, reaches every revision without being
made twice. A revision is either one file or a folder, laid out however a large
project needs:

```
models/elmstead/
  index.ts                     the building as it is (the base)
  constraints.ts
  revisions/
    knock-through.ts           a file revision: elmstead@knock-through
    rear-extension/            a folder revision: elmstead@rear-extension
      index.ts                 default-exports the revised BuildingModel
      constraints.ts           (optional) the revision's constraints
      ground/ ...              any modules index.ts imports
    shared/                    a folder without index.ts is not a revision: helpers for several
```

Build, check and render a revision by its path, as you would a model:
`npm run all models/elmstead/revisions/rear-extension`. Its outputs are named `<model>@<revision>`,
e.g. `out/elmstead@rear-extension.ifc`. Revision names are kebab-case. A revision has exactly its
base's storeys: it cannot add, remove or change a storey. `npm run build models/elmstead` builds the
model and then all its revisions, nested ones included (`--no-revisions` skips them); `render` does not.

`revise(base, edits)` applies the edits in order to a copy of the base:

```ts
// models/examples/example-cottage/revisions/rear-extension.ts (a sketch; the real one does more)
import base from "../index.js";
import {
  addTo,
  door,
  mm,
  remove,
  revise,
  update,
  wall,
  wallOf,
  type Wall,
} from "../../../../src/backend/model/index.js";

const north = wallOf(base, "wall-north");

export default revise(base, [
  remove("window-kitchen", "wall-living-kitchen"),
  update("wall-north", (w: Wall) => ({ ...w, name: "North wall, now inside the lean-to" })),
  addTo("storey-ground", {
    walls: [
      wall(
        "wall-lean-to-north",
        { x: mm(0), y: mm(8000) },
        { x: mm(8000), y: mm(8000) },
        { thickness: mm(200), height: mm(2400) },
      ),
    ],
    openings: [door("doorway-lean-to", north, mm(1500), { width: mm(900), height: mm(2100) })],
  }),
]);
```

| Edit                                                                                                                                   | Does                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `remove(...ids)`                                                                                                                       | removes elements or components, by id or by the element itself                        |
| `replace(...elements)`                                                                                                                 | puts each element or component in the place of the one with its id                    |
| `update(id, (current) => next)`                                                                                                        | changes an element or component from its current value, keeping its place in its list |
| `addTo(storey, { walls, openings, slabs, rooms, stairs, railings, beams, trusses, gutters, downpipes, chimneys, furnishings, roofs })` | adds elements to a storey, by collection                                              |
| `addComponents({ doors, windows })`                                                                                                    | adds door and window designs                                                          |

`update` is the edit for changing part of an element: its function gets a copy of the element as it
is at that point in the edit list, with every earlier edit applied, and returns the new value, which
must keep the id and is checked as a replacement is. Annotate the parameter to get the element's
fields: `update("room-bed2", (r: Room) => ({ ...r, name: "Bathroom" }))`. Use `replace` for a
whole new value.

To read a value from the base, such as a wall to put a door in or a room's outline to place
furniture in, use the lookups: `storeyOf(model, id)`, `wallOf`, `roomOf`, `slabOf`, `openingOf`,
`doorOf`, `windowOf` and `furnishingOf`. Each finds the element on any storey, typed, and fails the
revision with an ERROR naming the id when the model has no element of that kind with it, so there is
no `find(...)!` or `as Door`. A lookup returns the model's own value, not a copy, and the model is
shared with everything else that imports it, so read it or spread it (`{ ...wall, name }`), never
change it in place. Its result is typed read-only, so `wallOf(base, id).thickness = ...` doesn't
compile, though a change inside one of its nested values, an array such as `outline` or an object
such as `start` or `swing`, still would.

An error thrown inside an `update`'s function fails the revision with an ERROR against the id being
updated, with where in the file it was thrown. A failed lookup inside it names the id it looked
for instead. The function can't be `async`: it returns the new value itself.

An edit that names an id the model doesn't have, adds an id it already has, adds to a storey it
doesn't have, touches a storey, or puts a value its collection doesn't accept (a railing in place
of a wall) fails the revision with an ERROR against that id. So a revision breaks loudly when its
base changes under it, rather than silently editing something else.

Removing doesn't cascade. Removing a wall leaves its openings, and the checks report them, so the
revision lists each demolished opening and the change stays readable.

Edit through `revise`, never by changing the base's objects. `ground.walls.push(...)` in a revision
changes the base itself, for every model loaded in the same process.

### A revision's constraints

A revision is checked against its base's constraints, unchanged, so it can't quietly move what was
measured. When it does change something measured, say so in the revision's own constraints file:
`revisions/<revision>.constraints.ts` beside a file revision, or `constraints.ts` inside a folder
revision. It normally edits the base's groups:

```ts
// models/elmstead/revisions/rear-extension/constraints.ts
import base from "../../constraints.js";
import {
  addGroups,
  inRoom,
  mm,
  removeConstraint,
  replaceConstraint,
  reviseConstraints,
  roomCorner,
} from "../../../../src/backend/constraints/index.js";

export default reviseConstraints(base, [
  removeConstraint("kitchen-rear-wall-length", "rear wall demolished for the extension"),
  replaceConstraint({
    id: "living-width",
    note: "architect's drawing A-102 rev C",
    from: roomCorner("south-west"),
    to: roomCorner("north-east"),
    measure: "x",
    distance: mm(4200),
  }),
  addGroups(
    inRoom("room-extension", [
      {
        id: "extension-width",
        note: "architect's drawing A-102 rev C",
        from: roomCorner("south-west"),
        to: roomCorner("south-east"),
        measure: "x",
        distance: mm(3600),
      },
    ]),
  ),
]);
```

| Edit                            | Does                                                                                     |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| `removeConstraint(id, note)`    | stops checking a base constraint on this revision; the note, which is required, says why |
| `replaceConstraint(constraint)` | puts a constraint in the place of the base's with the same id                            |
| `addGroups(...groups)`          | adds groups, by storey or room, for dimensions the proposal must meet                    |

Nothing is skipped for you. A base constraint the revision breaks is an ERROR that names the file to
revise it in:

```
ERROR   bathroom-corner-to-window-centre: wall-east is not in the model (room-bathroom); the revision can remove or replace it in models/examples/example-cottage/revisions/rear-extension.constraints.ts
```

A replaced or added constraint is a measurement like any other: take it from a real source, such as
the proposal drawings, and say which in its `note`. The summary line counts the edits:

```
constr  models/elmstead/revisions/rear-extension/constraints.ts: 33 of 33 met (2 removed, 1 replaced, 3 added)
```

### Openings move with their wall

An opening is placed by `offsetAlongWall` from its wall's start, and so is a recess. Replacing a wall
with one whose start has moved shifts every opening and recess in it, although they themselves aren't edited.
Lengthen a wall at its end, or re-place its openings in the same revision.

### What a revision changes: the diff

`check`, `build` and `all` on a revision print its diff against the base in one line:

```
diff    example-cottage@rear-extension: 6 added, 2 changed, 3 removed
```

`build` also writes `out/<model>@<revision>.diff.json`, listing each element's id, kind and storey,
which the viewer's Diff mode draws:

- **Added** elements are in the revision only, and **removed** ones in the base only. A renamed
  element is both: its old id is removed and its new id added.
- **Changed** elements are in both, but their JSON differs, or they moved to another storey. A storey
  is changed only when its own fields, such as its elevation, change. Editing what's on it doesn't
  count.
- **An element on a host is also changed** when its host moves: a door, window, recess, canopy or
  surround when its wall changes, and a roof window or dormer when its plane's frame (eaves, pitch,
  thickness) changes, not the plane's outline or the other planes of its roof. A wall whose only change
  is its end sliding along its own line, further or sooner, moves nothing on it, as everything on it is
  measured from the wall's start. Each kind's host is recorded once, as `host` in the element-kind table
  (`src/shared/schema/kinds.ts`).
- **An opening or dormer is also changed** when its component changes, since that reshapes it without
  touching its own JSON.
- **A recess** is part of its wall's body, so its wall is also changed when a recess on it is added,
  removed or changed: the viewer paints meshes, and an unfilled void has none. That does not move the
  windows or canopies on the wall.
- **A stair** is compared as a whole, its flights, landings and winders included.
- **A furnishing** is compared like any other element, so a moved or resized one is changed.

The diff lists elements whole, but `diff.json` also gives `parts`: for a changed wall, slab, room or roof
plane whose only change is its footprint (a wall's start and end) or outline, the plan region it gained
and the region it lost. Diff mode draws just those. An element changed in any other field, such as its
thickness, height or pitch, has no parts and is drawn whole. The diff never reports a problem and never
changes the exit status: adding and removing things is what a revision is for.

### Nested revisions: a revision of a revision

A proposal that builds on another, such as furnishing the room an earlier proposal frees up, is a
nested revision. It sits in the parent's own `revisions/` folder, so its parent must be a folder
revision. A file revision becomes one by moving to `<name>/index.ts`, with a `../` added to each
relative import.

```
models/williamson-street/revisions/
  bathroom-into-bedroom-2/       the parent: williamson-street@bathroom-into-bedroom-2
    index.ts
    revisions/
      study-desk.ts              williamson-street@bathroom-into-bedroom-2@study-desk
      study-bed/index.ts         williamson-street@bathroom-into-bedroom-2@study-bed
```

A real one to copy is the cottage's
[`furnished/revisions/home-office.ts`](../models/examples/example-cottage/revisions/furnished/revisions/home-office.ts),
`example-cottage@furnished@home-office`. It takes the furnished cottage and makes its bedroom a home
office: it removes the bed, renames the room and adds a day bed and a desk chair. Its diff lists only
those four changes, not the furniture its parent added.

A nested revision imports its parent's `index.ts`, as a top-level revision imports the model:
`../index.js` from a file revision, and `../../index.js` from a folder revision's `index.ts`. Then
it calls `revise` on the parent. Nesting can go to any depth. Every name in the chain must be
kebab-case, and the output name joins them with `@`.

A nested revision's base is its parent, not the model:

- it reads what it changes from its parent: `wallOf(parent, id)` and the other lookups, and `update`
  to change an element, whose function gets the parent's version. Don't rebuild an element from the
  base model's modules (`../../../first/walls.js`): `replace` would put the base's version back and
  silently undo anything the parent changed on it. Import the base's modules only for named
  dimensions and helpers;
- it keeps its parent's storeys;
- `diff.json` and the diff summary line compare it with the parent, so they show only this step's
  changes. The viewer's Diff mode and the Diff snapshots compare it with the model (Existing), so
  they also colour what its parents change;
- without a constraints file of its own, it is checked against its nearest ancestor's (the parent's,
  or the parent's parent's, up to the model's). Its own constraints file revises that ancestor's
  groups, imported from wherever that file is.

Building the parent builds its nested revisions after it, and so does `npm run watch` when the
parent changes. In the viewer, a nested revision is a row beneath its parent; checking it checks its
parent first, and Arrow Left and Right step through the checked revisions in the order they were
checked.

### Stacking revisions

Sibling revisions are written separately, each against the model, but the viewer can show several at
once: checking their rows in the revision tree stacks them, in the order they were checked (see
[The viewer](rendering.md#the-viewer)). `build` writes nothing for a stack: the viewer composes the
revisions' built outputs, and the dev and preview server writes the geometry of merged elements, so
build each revision first. Each revision's diff against the model is applied
in turn, and where two change one element they merge field by field against the model:

- a field only one revision changes takes its value, and two equal changes are kept, so one revision
  can move a wall's `start` and another its `end`;
- a door, window, recess, canopy, surround, roof window or dormer one revision changes is drawn on
  its host where another revision moved it;
- a field two revisions change differently is a **clash**: the later one wins, and the viewer marks
  both rows and names the id and field (`wall-garden-boundary.end`) in the status line;
- an element one revision removes and another changes is a clash too, and it is removed; two
  revisions adding one id differently is a clash, and the later one wins.

A field is merged whole, so two edits to different points of one outline still clash. A nested
revision is never merged with its parent: the viewer applies only the last of the chain, which
already holds its parents' changes. A clash is not an error and the checks do not run on the merged
model, so a stack can draw something no single revision would, such as a merged wall crossing
another; when two proposals need to agree, write one as a nested revision of the other. The rules
are in the [model-diff spec](../openspec/specs/model-diff/spec.md) (_A revision's diff is a patch_).

### When to make the base parametric instead

Edits act on the values the base produced, not on the dimensions they were derived from. That suits
additions and demolitions. It suits reshaping poorly: moving Elmstead's rear wall means replacing
the wall, every room traced along it, the slabs and the openings, all derived from one value in
`shared.ts`. When a revision needs that, have the base module export a function of the dimension,
make its default export call it with the measured value, and have the revision call it with the
proposed one before applying `revise` for the rest.

## Things the schema does not have yet

Room heights (rooms are 2D outlines in IFC), wall types (external or internal),
curved walls, spiral stairs, winders in the middle of a stair or after a landing, and furnishings
beyond the twelve kinds (kitchen units, wardrobes, appliances, round tables). Don't approximate these with the existing types. Propose a
schema change instead (see [Development](development.md#adding-a-new-element-type), and the
[add-support-for-new-element-types](../.agents/skills/add-support-for-new-element-types/SKILL.md) skill).
[IFC coverage](ifc-coverage.md) lists what IFC4 has that the output doesn't write yet.
