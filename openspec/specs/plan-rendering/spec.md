# plan-rendering Specification

## Purpose

Per-storey plan drawings drawn as SVG straight from the model, not from the IFC, and rasterised to
PNG (`src/render/plan.ts`, `png.ts`, `style.ts`). The plans are the quickest visual check of an
edit.

## Requirements

### Requirement: One plan per storey

`render` SHALL write `out/<name>.<storey-id>.plan.svg` and a PNG of it for every storey. The SVG
SHALL be at 1 px = 10 mm and the PNG rasterised at 2×.

#### Scenario: Two-storey model

- **WHEN** a model has storeys `storey-ground` and `storey-first`
- **THEN** render writes a plan SVG and PNG for each

### Requirement: Plan geometry

The plan SHALL draw, in order:

1. slab outlines, dashed, with ground slabs filled in the ground colour;
2. room fills;
3. walls at their true thickness, split around openings, and cut to the splayed outline of a window with a reveal;
4. door leaves with swing arcs, or, for a sliding door, its leaves as parallel lines in their tracks with no arc, or, for a rolling door, one curtain line across the opening at the middle of the wall's thickness with a filled guide block at each end and no arc;
5. window symbols: an outline, two glazing lines, and a block for each frame piece or vertical bar the cut passes through. The outline SHALL follow a window's reveal, and so SHALL the dashed outline of a window the cut misses.

#### Scenario: Door in a wall

- **WHEN** a wall has a door
- **THEN** the wall is drawn in pieces either side of the opening and the door shows a leaf and swing arc on the side it opens to

#### Scenario: Doorway

- **WHEN** a wall has a door with `doorway: true`
- **THEN** the wall is drawn in pieces either side of the opening and no leaf or swing is drawn

#### Scenario: Window with a reveal

- **WHEN** a window the cut passes through has a reveal on its wall's left face
- **THEN** the wall pieces either side end square from the right face to the middle and angled from the middle to the left face, and the window's outline fills the splayed gap

#### Scenario: Sliding door

- **WHEN** a wall has a door with `sliding: true` whose design's glazing has four columns
- **THEN** the door draws four leaf lines parallel to the wall, each in its own track across the
  wall's thickness and overlapping its neighbours, with a tick at each end, and no swing arc

#### Scenario: Rolling door

- **WHEN** a wall has a door with `rolling: true`
- **THEN** the door draws one curtain line along the opening at the middle of the wall's
  thickness, a filled guide block at each end inside the wall, and no leaf or swing arc; its group
  has the `door` class, its `data-id` and `data-rolling="true"`

### Requirement: Ground floor fill

The plan SHALL draw a slab whose material is `ground` with a ground-coloured fill, a slab whose
material is `paving` with a paving-coloured fill, a slab whose material is `grass` with a
grass-coloured fill, and a slab whose material is `soil` with a soil-coloured fill, in the floor
layer beneath room fills, in both the plan and the viewer's floor overlay. Each colour SHALL be
distinct from room fills and from the wall, room and paper colours the plan-versus-3D comparison
classifies. A concrete slab SHALL keep its existing presentation.

#### Scenario: Ground slab fill

- **WHEN** a storey has a slab with `material: "ground"`
- **THEN** the plan fills its outline with the ground colour, distinct from room fills

#### Scenario: Paving slab fill

- **WHEN** a storey has a slab with `material: "paving"`
- **THEN** the plan fills its outline with the paving colour, distinct from room fills, the ground colour and the concrete slab fill

#### Scenario: Grass slab fill

- **WHEN** a storey has a slab with `material: "grass"`
- **THEN** the plan fills its outline with the grass colour, distinct from room fills, the ground colour, the paving colour and the concrete slab fill

#### Scenario: Soil slab fill

- **WHEN** a storey has a slab with `material: "soil"`
- **THEN** the plan fills its outline with the soil colour, distinct from room fills, the ground colour, the paving colour, the grass colour and the concrete slab fill

#### Scenario: Viewer floor overlay

- **WHEN** the viewer composites its plan-style floor for a storey with a ground, paving, grass or soil slab
- **THEN** the slab reads in its own external colour, not the room-fill colour

#### Scenario: Ground pixels are not comparable

- **WHEN** the plan-versus-3D comparison classifies a pixel of a ground fill
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it

#### Scenario: Paving pixels are not comparable

- **WHEN** the plan-versus-3D comparison classifies a pixel of a paving fill
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it

#### Scenario: Grass pixels are not comparable

- **WHEN** the plan-versus-3D comparison classifies a pixel of a grass fill
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it

#### Scenario: Soil pixels are not comparable

- **WHEN** the plan-versus-3D comparison classifies a pixel of a soil fill
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it

### Requirement: Plan annotations

Over the geometry the plan SHALL draw, in order:

1. room labels (name and area in m²) and room dimensions: the longest clear wall-to-wall span along plan x and along plan y of the room's `dimensionOutline` when it has one, otherwise its `outline`;
2. element ids in red, only with `--ids`;
3. overall dimensions, along plan x and plan y of the drawing's extent;
4. a title, a north arrow pointing to true north (straight up on a true-north-up plan), and a 5 m scale bar.

#### Scenario: Ids flag

- **WHEN** render runs with `--ids`
- **THEN** every element's id is drawn on the plan in red, and without the flag none are

#### Scenario: Room with a dimension outline

- **WHEN** a room has a `dimensionOutline`
- **THEN** its dimension figures measure that outline, while its label and area use `outline`

#### Scenario: North arrow

- **WHEN** a plan is drawn true north up
- **THEN** its north arrow points straight up the sheet, whatever the model's `northAngle`

### Requirement: Queryable SVG

Every element SHALL be an SVG group with a `class` (`wall`, `door`, `window`, `room`,
`room-dimensions`, `slab`, `stair`, `stair-flight`, `stair-landing`, `stair-winder`, `railing` or `furnishing`) and a
`data-id` of its model id.

#### Scenario: Finding a wall

- **WHEN** the SVG is queried for `[data-id="wall-south"]`
- **THEN** it returns the group drawing that wall

#### Scenario: Finding a stair flight

- **WHEN** the SVG is queried for `[data-id="stair-flight-lower"]`
- **THEN** it returns the group drawing that flight

#### Scenario: Finding a stair winder

- **WHEN** the SVG is queried for `[data-id="stair-winder-turn"]`
- **THEN** it returns the group drawing that winder

#### Scenario: Finding a railing

- **WHEN** the SVG is queried for `[data-id="railing-front-north"]`
- **THEN** it returns the group drawing that railing

#### Scenario: Finding a furnishing

- **WHEN** the SVG is queried for `[data-id="sofa-living"]`
- **THEN** it returns the group drawing that furnishing

### Requirement: Deterministic drawings

Numbers in the SVG SHALL have one decimal place. Text SHALL use the bundled DejaVu fonts, and resvg
SHALL NOT load system fonts, so the same model gives the same SVG and PNG on every machine. The
example cottage's ground-floor SVG SHALL be snapshot-tested.

#### Scenario: Renderer change

- **WHEN** the plan output changes
- **THEN** `npm test` fails on the SVG snapshot until it is reviewed and updated with `npx vitest run -u`

### Requirement: Stair symbols

Each stair SHALL be an SVG group with class `stair` and its model id. Its flights and landings SHALL
be groups with classes `stair-flight` and `stair-landing` and their ids. A flight SHALL draw its
footprint, tread lines at each going and an arrow along its walking direction; a landing SHALL draw
its outline. Stairs SHALL be the last geometry layer, after the window symbols, and SHALL be drawn
in full rather than cut.

#### Scenario: Half-turn stair symbols

- **WHEN** a stair has two flights and one landing
- **THEN** the plan has two `stair-flight` groups, one `stair-landing` group and two walking-direction arrows

#### Scenario: Stair ids with the flag

- **WHEN** render runs with `--ids`
- **THEN** the stair, flight and landing ids are drawn on the plan

#### Scenario: Stair outside the room outlines

- **WHEN** a stair lies outside every room and slab outline
- **THEN** the plan's drawing extent still includes it

#### Scenario: Landing above the cut height

- **WHEN** a half landing sits at 1525 mm, above `CUT_HEIGHT`
- **THEN** the plan still draws the landing and the upper flight, because `CUT_HEIGHT` gates only which openings are cut

### Requirement: Stairs stay out of the viewer's plan overlay

Stairs SHALL be drawn by `renderPlan` alone. `renderFloor`, `renderWallTops` and
`renderPlanAnnotations`, which `src/frontend/scene/labels.ts` composites into its plan-style overlay, SHALL NOT
draw them, so the plan-style overlay is unchanged. The viewer's stair readability recolour is
separate presentation (see `ifc-viewer`), not part of the overlay.

#### Scenario: Shared renderer functions emit no stair

- **WHEN** `renderFloor`, `renderWallTops` or `renderPlanAnnotations` runs on a storey with a stair
- **THEN** its SVG contains no `stair`, `stair-flight`, `stair-landing` or `stair-winder` group

#### Scenario: Viewer overlay is unchanged

- **WHEN** the viewer builds its plan-style overlay for a storey with a stair
- **THEN** the overlay is what it was before this change, and the stair appears only as IFC geometry

### Requirement: Stair plan colours

Stair flights, landings, tread lines and arrows SHALL be drawn in colours that the plan-versus-3D
comparison classifies as neither wall, room nor paper, so stair pixels on the plan are ignored rather
than compared against the 3D top view. The stair line colour SHALL NOT be the plan's wall colour,
whose long runs also set the comparison's alignment box.

#### Scenario: Stair pixels are not comparable

- **WHEN** the plan-versus-3D comparison classifies a pixel of a stair flight, tread line or landing
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it

#### Scenario: Stair drawn in the wall colour

- **WHEN** a stair's footprint is drawn in the plan's wall colour
- **THEN** the comparison treats it as wall pixels on the plan and nothing on the 3D side, which is a defect this requirement prevents

### Requirement: Railing symbols

The plan SHALL draw each railing as a straight line from `start` to `end`, with a tick at each
derived post position when it is free-standing and no ticks when it is wall-mounted, in a railing
colour distinct from the wall, room and paper colours the plan-versus-3D comparison classifies.
Railings SHALL be drawn after walls and openings and before stairs, so stairs remain the last
geometry layer.

#### Scenario: Railing on the plan

- **WHEN** a storey has a free-standing railing
- **THEN** the plan has a `railing` group with the railing's id, drawn as a line with post ticks

#### Scenario: Wall-mounted railing on the plan

- **WHEN** a storey has a wall-mounted railing
- **THEN** the plan has a `railing` group with the railing's id, drawn as a line with no post ticks

#### Scenario: Railing pixels are not comparable

- **WHEN** the plan-versus-3D comparison classifies a pixel of the railing colour
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it

#### Scenario: Railing layer order

- **WHEN** a storey has a railing and a stair
- **THEN** the railing group is drawn after the walls and before the stair group

### Requirement: Railing plan extent

The plan's drawing extent SHALL include railing points even when they lie outside every room, slab
and stair outline. `renderFloor`, `renderWallTops` and `renderPlanAnnotations` SHALL NOT draw
railings and SHALL keep the extent they had before the railing existed, so the viewer's plan-style
overlay is unchanged.

#### Scenario: Railing outside the outlines

- **WHEN** a railing lies outside every room, slab and stair outline
- **THEN** the plan's drawing extent still includes it

#### Scenario: Viewer overlay extent unchanged

- **WHEN** `renderFloor`, `renderWallTops` or `renderPlanAnnotations` runs on a storey with an
  outlying railing
- **THEN** its bounds equal the bounds for the same storey with the railing removed

#### Scenario: Shared renderers emit no railing

- **WHEN** `renderFloor`, `renderWallTops` or `renderPlanAnnotations` runs on a storey with a railing
- **THEN** its SVG contains no railing group

### Requirement: Railing ids

With `--ids`, the plan SHALL draw each railing's id in red like any other element's; without the
flag it SHALL draw none.

#### Scenario: Railing id with the flag

- **WHEN** render runs with `--ids` on a storey with a railing
- **THEN** the railing's id is drawn in red

#### Scenario: Railing id without the flag

- **WHEN** render runs without `--ids`
- **THEN** no railing id is drawn

### Requirement: Overlay drawings as primitives

The floor, wall-top and annotation overlays SHALL each be available as drawing primitives with the
plan area they cover. A primitive is a filled or stroked polygon, a polyline, a line or a text,
carrying its colours, stroke width and dash pattern explicitly, in drawing order. Each overlay's SVG
SHALL be serialised from those primitives, so the SVG and the primitives always agree.

#### Scenario: SVG and primitives agree

- **WHEN** an overlay is rendered for a storey
- **THEN** serialising its primitives gives exactly its SVG

#### Scenario: Explicit styling

- **WHEN** the annotation overlay is rendered
- **THEN** each dimension line carries its stroke colour and width, and each figure its halo, on the
  primitive itself rather than from a stylesheet, and the SVG renders as it did before

#### Scenario: Plan sheet unchanged

- **WHEN** `renderPlan` runs on a model after this change
- **THEN** its SVG is byte for byte what it was before, and the plan snapshot test passes unchanged

### Requirement: Plans are drawn true north up

The plan SHALL be drawn turned by the site's `northAngle`, so true north points straight up the
sheet, as on a site location plan. The sheet SHALL be sized to the turned drawing, with the usual
margins. Text SHALL stay upright, and dimension figures SHALL read along their lines. A model with
no `northAngle` SHALL draw as before. The scale and the queryable groups SHALL be unchanged.

#### Scenario: Model with a north angle

- **WHEN** a model's `northAngle` is 135°
- **THEN** its plans are turned 135° clockwise on the sheet, so plan +y points down and to the right, and every wall stays within the sheet's margins

#### Scenario: Model with no north angle

- **WHEN** a model has no `northAngle`
- **THEN** its plans are identical to those drawn without this requirement, and the example cottage's SVG snapshot is unchanged

#### Scenario: Room labels on a turned plan

- **WHEN** a plan is turned
- **THEN** room names and areas are horizontal on the sheet, and the room dimension lines lie along the room's turned walls, with their figures kept clear of the label

### Requirement: Project orientation on request

The plan renderer SHALL also draw a storey in project orientation, with plan +y up and no turn,
when asked to. Comparisons that align on rows and columns of wall pixels SHALL use this. `render`'s
output files SHALL always be true north up.

#### Scenario: Project orientation

- **WHEN** a plan is drawn in project orientation for a model whose `northAngle` is 135°
- **THEN** it is drawn with plan +y up, as without a north angle, and its north arrow points 135° counter-clockwise from up

### Requirement: Winder symbols

A winder SHALL be a group with class `stair-winder` and its model id inside its stair's group. It
SHALL draw its outline, a tread line along each interior fan line and an arrow along its walking
line, from the middle of its entry edge to the start of the flight after it, or to the middle of its
exit edge when it is the last segment. It SHALL be drawn in the stair layer, in full rather than cut.

#### Scenario: Winding stair symbols

- **WHEN** a stair has a winder of 3 risers and one flight
- **THEN** the plan has one `stair-winder` group with two fan tread lines, one `stair-flight` group and two walking-direction arrows

#### Scenario: Closing winder arrow

- **WHEN** a stair has one flight followed by a winder of 3 risers
- **THEN** the winder's arrow runs from the middle of its entry edge to the middle of its exit edge and ends there

#### Scenario: Winder ids with the flag

- **WHEN** render runs with `--ids` on a model with a winder
- **THEN** the winder's id is drawn on the plan with the stair and flight ids

#### Scenario: Winder outside the room outlines

- **WHEN** a winder lies outside every room or slab outline
- **THEN** the plan's drawing extent still includes it

### Requirement: Roofs stay off storey plans

A storey plan SHALL NOT draw roofs or roof windows: they lie above the plan's cut. Roofs and roof
windows SHALL NOT add SVG groups, labels with `--ids`, or extent to the plan, and a roof window
SHALL NOT be drawn as an uncut window. The shared overlay renderers SHALL NOT draw them either. A
storey's plan SHALL be byte-identical with and without its roofs and roof windows.

#### Scenario: Attic with a roof

- **WHEN** the attic storey has a roof whose outline overhangs every wall, room and slab
- **THEN** the attic plan SVG is byte-identical to the same storey without the roof, and has no
  `roof` group

#### Scenario: Ids on

- **WHEN** a plan with a roofed storey is rendered with `--ids`
- **THEN** no roof, roof-plane or roof-window id is drawn

#### Scenario: Roof window

- **WHEN** a storey's roof has a roof window
- **THEN** the storey's plan SVG is byte-identical to the same storey without the roof window

### Requirement: Furnishing symbols

The plan SHALL draw each furnishing as the outline of the footprint of each of its parts, leaving
out a part whose footprint lies wholly inside the footprint of a higher part, so what shows is what
is seen from above. Outlines SHALL follow the furnishing's rotation and use a furnishing colour
distinct from the wall, room and paper colours the plan-versus-3D comparison classifies. Furnishings
SHALL be drawn after walls and openings and before railings and stairs.

#### Scenario: Table seen from above

- **WHEN** a storey has a table
- **THEN** the plan has a `furnishing` group with the table's id containing one rectangle, the tabletop, and no outlines for its legs

#### Scenario: Chair has a seat and a back

- **WHEN** a storey has a chair
- **THEN** its group contains an outline for the seat and one for the back, and none for the legs beneath the seat

#### Scenario: Bath shows its recess

- **WHEN** a storey has a bath
- **THEN** its group contains the outer outline of the rim and the inner outline of the recessed floor

#### Scenario: Rotated furnishing

- **WHEN** a sofa has `rotation: 90` and the plan is drawn with the project orientation
- **THEN** its outlines are the unrotated outlines turned a quarter turn counter-clockwise about its `at`

#### Scenario: Furnishing on a north-up sheet

- **WHEN** a plan is drawn true north up for a site with a non-zero `northAngle`
- **THEN** each furnishing's outlines are turned with the rest of the drawing, so they keep their place against the walls

#### Scenario: Furnishing pixels are not comparable

- **WHEN** the plan-versus-3D comparison classifies a pixel of a furnishing colour
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it

#### Scenario: Furnishing layer order

- **WHEN** a storey has a furnishing, a railing and a stair
- **THEN** the furnishing group is drawn after the walls and before the railing and stair groups

#### Scenario: Unfurnished storey

- **WHEN** a storey has no furnishings
- **THEN** its plan has no `furnishing` group

### Requirement: Furnishing plan extent

The plan's drawing extent SHALL include furnishing footprints even when they lie outside every room,
slab and stair outline. `renderFloor`, `renderWallTops` and `renderPlanAnnotations` SHALL NOT draw
furnishings and SHALL keep the extent they had before furnishings existed, so the viewer's
plan-style overlay is unchanged.

#### Scenario: Furnishing outside the outlines

- **WHEN** a furnishing lies outside every room, slab and stair outline
- **THEN** the plan's drawing extent still includes its footprint

#### Scenario: Viewer overlay extent unchanged

- **WHEN** `renderFloor`, `renderWallTops` or `renderPlanAnnotations` runs on a storey with an outlying furnishing
- **THEN** its bounds equal the bounds for the same storey with the furnishing removed

#### Scenario: Shared renderers emit no furnishing

- **WHEN** `renderFloor`, `renderWallTops` or `renderPlanAnnotations` runs on a storey with a furnishing
- **THEN** its SVG contains no furnishing group

### Requirement: Furnishing ids

With `--ids`, the plan SHALL draw each furnishing's id in red like any other element's; without the
flag it SHALL draw none.

#### Scenario: Furnishing id with the flag

- **WHEN** render runs with `--ids` on a storey with a furnishing
- **THEN** the furnishing's id is drawn in red

#### Scenario: Furnishing id without the flag

- **WHEN** render runs without `--ids`
- **THEN** no furnishing id is drawn

### Requirement: Furnishing labels

The plan SHALL draw each furnishing's label (see the furnishings spec) centred on its `at`, inside
its `furnishing` group, whether or not `--ids` is given. The text SHALL stay upright and left to
right on the sheet whatever the furnishing's rotation and the drawing's orientation. With `--ids`,
the furnishing's id SHALL still be drawn, below its label so the two do not overwrite one another.

#### Scenario: Label on the plan

- **WHEN** a storey has an unnamed sofa
- **THEN** its `furnishing` group contains the text `Sofa` and the text `2000 × 900 × 850`

#### Scenario: Rotated furnishing

- **WHEN** a sofa has `rotation: 90`
- **THEN** its label is drawn at the same point, upright and unrotated, and its outlines are turned

#### Scenario: Ids flag

- **WHEN** render runs with `--ids` on a storey with a furnishing
- **THEN** the furnishing's label and its red id are both drawn, and the id lies below the label

#### Scenario: Unfurnished storey

- **WHEN** a storey has no furnishings
- **THEN** its plan has no furnishing label

### Requirement: Furnishing labels do not disturb the plan-versus-3D comparison

A furnishing label's text SHALL be drawn in a colour that the plan-versus-3D comparison classifies as
neither wall, room nor paper, with no halo, outline or backing of a colour it does classify, so that
the label's pixels are skipped and the pixels around it are unchanged.

#### Scenario: Label colour is ignored

- **WHEN** the colour of a furnishing label's text is checked against the comparison's classifier
- **THEN** it is ignored, as the furnishing outline colours are

#### Scenario: No backing

- **WHEN** a furnishing label is drawn over a room tint
- **THEN** the pixels around its text keep the room tint

### Requirement: Furnishing labels stay off the shared renderers

`renderFloor`, `renderWallTops` and `renderPlanAnnotations` SHALL NOT draw furnishing labels. The
plan's drawing extent SHALL stay the bounds of the walls, slabs, rooms, stairs, railings and
furnishing footprints, and SHALL NOT grow to fit a label.

#### Scenario: Shared renderers emit no furnishing label

- **WHEN** `renderFloor`, `renderWallTops` or `renderPlanAnnotations` runs on a storey with a furnishing
- **THEN** its SVG contains no furnishing label

#### Scenario: Label wider than its furnishing

- **WHEN** a chair lies at the edge of the plan and its label is wider than the chair
- **THEN** the drawing's extent is the bounds of the plan's walls, slabs, rooms, stairs, railings and furnishing footprints, with nothing added for the label

### Requirement: Dormers show on their storey plan

A storey plan SHALL draw each dormer as an indication of where it is: the opening it cuts in the
host roof, its front wall, and the window in that wall. The drawing SHALL use the plan's usual wall,
window, glass and slab styles, and one SVG group per dormer whose `data-id` is the dormer's id. The
dormer SHALL NOT add to the plan's extent.

#### Scenario: Attic with a dormer

- **WHEN** the attic storey has a dormer whose front wall stands inside the storey's walls
- **THEN** the attic plan SVG has a `dormer` group with the dormer's id, a `dormer-opening` outline,
  a `dormer-wall` front wall and a `window` group with the id `<dormer>#window`

#### Scenario: Ids on

- **WHEN** a plan with a dormered storey is rendered with `--ids`
- **THEN** the dormer's id is drawn at its opening

#### Scenario: Extent unchanged

- **WHEN** a dormer is added to a storey
- **THEN** the plan's drawing extent and overall dimensions are the same as without it

### Requirement: Structural members on the plan

A storey plan SHALL draw each beam and truss after its walls and openings and before its
furnishings. A member's whole plan footprint SHALL be solid when any part of it is at or below the
plan cut, and dashed when it is wholly above the cut. A truss SHALL draw its two top chords and its
collar as three members.

#### Scenario: Beam cut by the plan

- **WHEN** a beam's section crosses the 1200 mm cut
- **THEN** its plan footprint is drawn solid in the structural colour

#### Scenario: Beam above the cut

- **WHEN** a beam lies wholly above the cut
- **THEN** its plan footprint is drawn dashed as overhead framing

#### Scenario: Truss members

- **WHEN** a storey has a truss
- **THEN** the plan draws its two top chords and its collar, each solid or dashed by the cut rule

### Requirement: Structural plan groups and extent

Each beam and truss SHALL be one SVG group with `class` `beam` or `truss` and `data-id` its id. Its
plan footprint, including each member's width, SHALL count towards the sheet's drawing extent. The
viewer's floor overlay SHALL keep its existing extent and SHALL NOT draw structural members.

#### Scenario: Ids on

- **WHEN** a plan with beams and trusses is rendered with `--ids`
- **THEN** each beam's and truss's id is drawn on the plan

#### Scenario: Extent

- **WHEN** a beam or truss, including its width, reaches beyond the storey's walls and rooms
- **THEN** the plan's drawing extent includes it

#### Scenario: Viewer overlay extent unchanged

- **WHEN** the viewer composites its floor overlay for a storey with beams and trusses
- **THEN** the overlay's extent is the same as without them

### Requirement: Structural plan colour

Beams and trusses SHALL be drawn in a structural colour distinct from the wall, room and paper
colours the plan-versus-3D comparison classifies, so the comparison skips them.

#### Scenario: Structural pixels are not compared

- **WHEN** the plan-versus-3D comparison classifies a pixel of the structural colour
- **THEN** it classifies as neither wall, room nor paper

#### Scenario: Structural colour is not the wall colour

- **WHEN** a beam is drawn on the plan
- **THEN** its stroke is not the plan's wall colour

### Requirement: Default window frame on the plan

A window symbol SHALL show a block for each default frame piece the cut passes through, as it does
for a design's own frame, so a window with no specified frame no longer draws as an outline and
glazing lines alone.

#### Scenario: Window with no component

- **WHEN** the cut height passes through a window with no component
- **THEN** its symbol has blocks for the frame's jambs

### Requirement: Ground level on the plan

Every plan's title block SHALL state the building's ground level in mm, and whether the plan's
storey is above ground, below ground or partly above ground, using the same rule as the IFC's
`AboveGround`. A model that omits `groundLevel` SHALL show 0 mm. This text SHALL NOT change the
plan geometry or the plan-versus-3D comparison.

#### Scenario: Storey below ground

- **WHEN** a plan is drawn for a storey whose `AboveGround` is `FALSE`
- **THEN** its title block states the ground level and "Below ground"

#### Scenario: Storey partly above ground

- **WHEN** a plan is drawn for a storey whose `AboveGround` is `UNKNOWN`
- **THEN** its title block states the ground level and "Partly above ground"

#### Scenario: Storey above ground

- **WHEN** a plan is drawn for a storey whose `AboveGround` is `TRUE`
- **THEN** its title block states the ground level and "Above ground"

#### Scenario: Model without a ground level

- **WHEN** a model omits `groundLevel`
- **THEN** every plan's title block states a ground level of 0 mm

#### Scenario: Geometry unchanged

- **WHEN** the title block gains the ground level
- **THEN** the plan's walls, fills and annotations are drawn exactly as before and the plan-versus-3D comparison is unchanged

### Requirement: Drainage on the plan

A storey plan SHALL draw each gutter and downpipe after its walls and openings and before its
furnishings. A gutter SHALL be drawn as its plan footprint, a band as wide as its `width` along its
run. A downpipe SHALL be drawn as a circle of its outside `diameter` at its plan point. Each SHALL be
solid when any part of it is at or below the plan cut, and dashed when it is wholly above the cut. A
downpipe SHALL be drawn on its own storey's plan only, even when it reaches other storeys.

#### Scenario: Gutter below the cut

- **WHEN** a gutter in a 700 mm parapet lies wholly below the 1200 mm cut
- **THEN** its plan footprint is drawn solid in the drainage colour

#### Scenario: Gutter above the cut

- **WHEN** a gutter lies wholly above the cut
- **THEN** its plan footprint is drawn dashed

#### Scenario: Downpipe crossing the cut

- **WHEN** a downpipe's top is above the cut and its bottom below it
- **THEN** its circle is drawn solid in the drainage colour

#### Scenario: Downpipe on another storey's plan

- **WHEN** a downpipe on the ground floor reaches the attic's level
- **THEN** it is drawn on the ground-floor plan and not on the attic plan

### Requirement: Drainage plan groups and extent

Each gutter and downpipe SHALL be one SVG group with `class` `gutter` or `downpipe` and `data-id` its
id. Its plan footprint SHALL count towards the sheet's drawing extent, including a gutter's width and
a downpipe's diameter. The viewer's floor overlay SHALL keep its existing extent and SHALL NOT draw
gutters or downpipes.

#### Scenario: Ids on

- **WHEN** a plan with a gutter and a downpipe is rendered with `--ids`
- **THEN** each one's id is drawn on the plan

#### Scenario: Extent

- **WHEN** a downpipe stands outside the storey's walls and rooms
- **THEN** the plan's drawing extent includes it

#### Scenario: Viewer overlay extent unchanged

- **WHEN** the viewer composites its floor overlay for a storey with a gutter and a downpipe
- **THEN** the overlay's extent is the same as without them

### Requirement: Drainage plan colour

Gutters and downpipes SHALL be drawn in a drainage colour distinct from the wall, room and paper
colours the plan-versus-3D comparison classifies, and from the structural colour, so the comparison
skips them.

#### Scenario: Drainage pixels are not compared

- **WHEN** the plan-versus-3D comparison classifies a pixel of the drainage colour
- **THEN** it classifies as neither wall, room nor paper

#### Scenario: Drainage colour is not the wall colour

- **WHEN** a gutter is drawn on the plan
- **THEN** its stroke is not the plan's wall colour

### Requirement: Recesses are cut out of the wall's fill

A recess that spans the plan's cut height SHALL be drawn with its footprint taken out of its wall's
fill, so the wall's outline steps back at the recess on the face it is cut into, and the recess does
not appear as a gap through the wall. A recess the cut height misses (entirely above or below it)
SHALL be drawn as a dashed outline over the uncut wall. A recess SHALL NOT be drawn as an opening: it
has no leaf, swing or jamb lines. A recess SHALL have an element group carrying its id.

#### Scenario: Alcove beside a breast

- **WHEN** a 450 mm wall has a 700 mm wide, 200 mm deep recess in its inner face
- **THEN** the plan's wall outline has a notch 700 mm wide and 200 mm deep there, and the wall's fill covers the 250 mm behind it

#### Scenario: Recess above the cut

- **WHEN** a recess starts above the plan's cut height
- **THEN** the wall's fill is whole there, and a dashed outline marks the recess over it

#### Scenario: Recess does not change the wall's extent

- **WHEN** a wall has a recess
- **THEN** the plan's overall extent is the same as without it

#### Scenario: Plan agrees with 3D

- **WHEN** a storey's plan and its IFC are compared
- **THEN** a wall with a recess has the same cut footprint in both

### Requirement: Chimneys on the plan

A storey plan SHALL draw each chimney after its walls and openings and before its furnishings. A
chimney SHALL be drawn as its plan footprint: the run by its `thickness`, on the side its
`justification` names. It SHALL be solid when any part of it is at or below the plan cut, and
dashed when it is wholly above the cut.

#### Scenario: Chimney below the cut

- **WHEN** a chimney starts below the 1200 mm plan cut and ends above it
- **THEN** its plan footprint is drawn solid in the chimney colour

#### Scenario: Chimney above the cut

- **WHEN** a chimney lies wholly above the cut
- **THEN** its plan footprint is drawn dashed

#### Scenario: Justified chimney

- **WHEN** a chimney's `justification` is `right`
- **THEN** its footprint lies to the right of the run looking from `start` to `end`

### Requirement: Chimney plan groups and extent

Each chimney SHALL be one SVG group with `class` `chimney` and `data-id` its id. Its plan footprint
SHALL count towards the sheet's drawing extent. The viewer's floor overlay SHALL keep its existing
extent and SHALL NOT draw chimneys.

#### Scenario: Ids on

- **WHEN** a plan with a chimney is rendered with `--ids`
- **THEN** the chimney's id is drawn on the plan

#### Scenario: Extent

- **WHEN** a chimney stands outside the storey's walls and rooms
- **THEN** the plan's drawing extent includes it

#### Scenario: Viewer overlay extent unchanged

- **WHEN** the viewer composites its floor overlay for a storey with a chimney
- **THEN** the overlay's extent is the same as without it

### Requirement: Chimney plan colour

Chimneys SHALL be drawn in a chimney colour distinct from the wall, room and paper colours the
plan-versus-3D comparison classifies, and from the structural, drainage and railing colours, so the
comparison skips them.

#### Scenario: Chimney pixels are not compared

- **WHEN** the plan-versus-3D comparison classifies a pixel of the chimney colour
- **THEN** it classifies as neither wall, room nor paper

#### Scenario: Chimney colour is not the wall colour

- **WHEN** a chimney is drawn on the plan
- **THEN** its fill and stroke are not the plan's wall colour

### Requirement: Wall material hatching

The plan SHALL fill a material wall's poché with a pattern of its own over the charcoal base:
a cross-hatch for `stone`, diagonal courses for `brick`, vertical lines for `timber`. The patterns
SHALL be defined once in the SVG and referenced by the wall pieces. A wall without a material SHALL
keep the plain charcoal fill.

#### Scenario: A stone wall is hatched

- **WHEN** a storey with a stone wall is rendered
- **THEN** the wall's pieces reference the stone pattern, whose base is the plan's wall colour

#### Scenario: An unmarked wall is plain

- **WHEN** a wall has no material
- **THEN** its pieces are filled with the plain wall colour, as before

#### Scenario: Hatch lines do not break the plan-versus-3D comparison

- **WHEN** a plan with hatched walls is compared against the 3D top view
- **THEN** the hatch stroke pixels classify as neither wall, room nor paper and are skipped, and the charcoal base still classifies as wall

### Requirement: Wall tops stay flat

The wall-top overlay the viewer composites SHALL fill a material wall with the plain wall colour,
never a pattern reference: the overlay is drawn as flat geometry, which cannot carry an SVG pattern.

#### Scenario: A hatched wall's tops are flat

- **WHEN** the wall-top overlay of a storey with a stone wall is built
- **THEN** the wall's polygons are filled with the plain wall colour and the viewer raises no colour warning

### Requirement: Canopies on the plan

A storey plan SHALL draw each canopy after its drainage and before its furnishings. A canopy SHALL
be drawn as its plan footprint: the board's run along the wall by its `projection` plus the 20 mm
embed, standing out
from its `face`. It SHALL be solid when any part of it is at or below the plan cut, and dashed when
it is wholly above the cut.

#### Scenario: Canopy above the cut

- **WHEN** a canopy's underside is above the 1200 mm plan cut
- **THEN** its plan footprint is drawn dashed in the canopy colour

#### Scenario: Canopy below the cut

- **WHEN** a canopy's board reaches below the cut
- **THEN** its plan footprint is drawn solid in the canopy colour

#### Scenario: Canopy on the left face

- **WHEN** a canopy's `face` is `left`
- **THEN** its footprint lies to the left of the wall looking from `start` to `end`

### Requirement: Canopy plan groups and extent

Each canopy SHALL be one SVG group with `class` `canopy` and `data-id` its id. Its plan footprint
SHALL count towards the sheet's drawing extent when the plan's canopy flag is set. The viewer's
floor overlay SHALL keep its existing extent and SHALL NOT draw canopies.

#### Scenario: Ids on

- **WHEN** a plan with a canopy is rendered with `--ids`
- **THEN** the canopy's id is drawn on the plan

#### Scenario: Extent

- **WHEN** a canopy projects beyond the storey's walls and rooms and the plan's canopy flag is set
- **THEN** the plan's drawing extent includes it

#### Scenario: Viewer overlay extent unchanged

- **WHEN** the viewer composites its floor overlay for a storey with a canopy
- **THEN** the overlay's extent is the same as without it, and the canopy is not drawn

### Requirement: Canopy plan colour

Canopies SHALL be drawn in a canopy colour distinct from the wall, room and paper colours the
plan-versus-3D comparison classifies, and from the structural, drainage, railing and chimney
colours, so the comparison skips them.

#### Scenario: Canopy pixels are not compared

- **WHEN** the plan-versus-3D comparison classifies a pixel of the canopy colour
- **THEN** it classifies as neither wall, room nor paper

#### Scenario: Canopy colour is not the wall colour

- **WHEN** a canopy is drawn on the plan
- **THEN** its fill and stroke are not the plan's wall colour

### Requirement: Surrounds on the plan

A storey plan SHALL draw each surround after its walls and openings and before its structure. A
surround SHALL be drawn as its band's strips: the two jambs, the head, and a bottom band when
`sillHeight` is above 0. Each strip SHALL be solid when any part of it is at or below the plan cut,
and dashed when it is wholly above the cut.

#### Scenario: Door surround at the cut

- **WHEN** a surround's inner rectangle starts at the floor and its head is above the 1200 mm cut
- **THEN** its jamb strips are drawn solid in the surround colour and its head dashed

#### Scenario: Window surround above the cut

- **WHEN** a surround lies wholly above the cut
- **THEN** all its strips are drawn dashed

#### Scenario: Surround on the left face

- **WHEN** a surround's `face` is `left`
- **THEN** its strips lie to the left of the wall looking from `start` to `end`

### Requirement: Surround plan groups and extent

Each surround SHALL be one SVG group with `class` `surround` and `data-id` its id. Its outer
rectangle SHALL count towards the sheet's drawing extent when the plan's surround flag is set. The
viewer's floor overlay SHALL keep its existing extent and SHALL NOT draw surrounds.

#### Scenario: Ids on

- **WHEN** a plan with a surround is rendered with `--ids`
- **THEN** the surround's id is drawn on the plan

#### Scenario: Extent

- **WHEN** a surround's band stands beyond the storey's walls and rooms and the plan's surround flag
  is set
- **THEN** the plan's drawing extent includes it

#### Scenario: Viewer overlay extent unchanged

- **WHEN** the viewer composites its floor overlay for a storey with a surround
- **THEN** the overlay's extent is the same as without it, and the surround is not drawn

### Requirement: Surround plan colour

Surrounds SHALL be drawn in a surround colour distinct from the wall, room and paper colours the
plan-versus-3D comparison classifies, and from the structural, drainage, railing, chimney and canopy
colours, so the comparison skips them.

#### Scenario: Surround pixels are not compared

- **WHEN** the plan-versus-3D comparison classifies a pixel of the surround colour
- **THEN** it classifies as neither wall, room nor paper

#### Scenario: Surround colour is not the wall colour

- **WHEN** a surround is drawn on the plan
- **THEN** its fill and stroke are not the plan's wall colour

### Requirement: Door symbols follow the leaf position

A door's plan symbol SHALL stand where its leaf stands across the wall when the door sets `leafAt`.
The wall-top gap overlay SHALL draw it the same way.

- A rolling door's curtain line and guide blocks SHALL be drawn at the leaf.
- A hinged door SHALL hinge on its leaf body's face on the side it opens towards.
- A sliding door's tracks SHALL spread across its leaf's body, where the IFC places its leaves.

A door without `leafAt` SHALL draw as before.

#### Scenario: Curtain against a face

- **WHEN** a rolling door with a framed design sets `leafAt: { face: "right" }`
- **THEN** its curtain line is drawn 35 mm inside the wall's right face, and the same distance the
  other side of the middle with `{ face: "left" }`

#### Scenario: Hinged door flush with the face it opens towards

- **WHEN** a hinged door that opens to the left sets `leafAt: { face: "left" }`
- **THEN** its plan symbol is the same as without `leafAt`
