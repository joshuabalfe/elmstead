# ifc-viewer Specification

## Purpose

A local browser viewer for the IFC files in `out/` (`src/frontend/`, ThatOpen components and
three.js, served by Vite). It is used interactively (`npm run view`) and headless, for the 3D snapshots and
the plan-versus-3D test.

## Requirements

### Requirement: Local, self-contained serving

The viewer SHALL serve the list of IFCs in `out/` as `/models.json`, the files in `out/`, and the
web-ifc WASM from `node_modules`, so nothing is loaded from a CDN. `ELMSTEAD_OUT_DIR` SHALL serve
another folder in place of `out/`. An IFC added to or changed in the output directory SHALL be
offered to open viewers as described in "Viewer reloads on rebuild".

#### Scenario: Rebuild while viewing

- **WHEN** `npm run build` rewrites an IFC while the viewer is open
- **THEN** the viewer updates in place, as "Viewer reloads on rebuild" requires, without reloading the page

### Requirement: Faithful IFC geometry

The viewer SHALL keep IFC coordinates unchanged (no move to the origin). It SHALL draw every item
as full geometry, never as LOD lines. In the scene Y SHALL be up and plan north SHALL be −Z.

#### Scenario: Close-up of a window

- **WHEN** the camera is close to a window with glazing bars
- **THEN** the bars and frame are drawn as solids, not lines

### Requirement: 3D snapshots

`render` SHALL save 3D snapshots of the IFC, taken in the viewer in headless Chromium. A missing
Chromium SHALL be a WARNING that still leaves the plans written; any other viewer failure SHALL be
an ERROR.

#### Scenario: Chromium missing

- **WHEN** Playwright's Chromium is not installed
- **THEN** render reports a WARNING suggesting `npm rebuild @playwright/browser-chromium`, writes the plans, closes the server and exits 0 if nothing else failed

#### Scenario: Viewer fails to load the IFC

- **WHEN** the viewer reports an error other than a missing browser
- **THEN** render reports an ERROR and exits 1 after closing the server and browser

### Requirement: Snapshot capture

`render` SHALL start the viewer on a free port and open it through Playwright with `?snapshot=1`
once per snapshot variant (plain; Diff for a revision), with the first camera's `?view=`. For the
first camera it SHALL wait for `window.__elmsteadReady` and save a 1200 × 900 PNG to
`out/<name>.3d-<view>.png` (Diff: `out/<name>.3d-diff-<view>.png`). Each later camera SHALL be drawn
by switching the view in the same page. The viewer server and browser SHALL close on every success
and failure path.

#### Scenario: Snapshots written

- **WHEN** `render` runs on a model that builds
- **THEN** it writes a 1200 × 900 `out/<name>.3d-<view>.png` for each camera and leaves no viewer server or browser running

#### Scenario: One page load per variant

- **WHEN** `render` writes a base model's five snapshots
- **THEN** the viewer page loads once, and the four later cameras are drawn by switching the view in that page

#### Scenario: A revision's two variants

- **WHEN** `render` writes a revision's plain and Diff snapshots
- **THEN** the viewer page loads once per variant, each with its first camera's view, and every later camera of that variant is drawn in the same page

### Requirement: Snapshot cameras

The snapshot cameras SHALL be perspective `sw`, `se`, `ne` and `nw`, at the model's plan corners,
and an orthographic `top`, true north up.
Snapshots SHALL show the IFC's own colours with labels off, apart from the stair readability
presentation, which snapshots keep so the steps read there too.

#### Scenario: One snapshot per camera

- **WHEN** `render` writes a model's snapshots
- **THEN** there are five, `sw`, `se`, `ne`, `nw` and `top`, in the IFC's colours (stairs in their
  readability presentation) with no room labels or dimensions

#### Scenario: Snapshots of a turned model

- **WHEN** `render` writes the snapshots of a model whose `northAngle` is 153°
- **THEN** `3d-top.png` has true north up, and the corner snapshots show the same plan corners as before

### Requirement: Annotations from the model

When labels are on, the viewer SHALL read `out/<name>.building.json` and draw:

- the topmost shown storey's plan dimensions, lying flat at its ceiling (10 mm above its tallest wall);
- that storey's room names and areas as camera-facing billboards anchored at the same ceiling, each
  turned to face the camera directly in every view, and drawn in front of walls and furniture
  instead of being hidden by them;
- a compass pointing to true north.

Labels SHALL be on by default and off in snapshots. The **Room Labels** switch or `?labels=0|1` SHALL
toggle them.

#### Scenario: Snapshot labels

- **WHEN** the viewer is opened with `?snapshot=1`
- **THEN** no room labels or dimensions are drawn

#### Scenario: Labels of a lower storey

- **WHEN** more than one storey is shown
- **THEN** only the topmost shown storey's room names, areas and dimensions are drawn

#### Scenario: Facing the camera

- **WHEN** the camera looks at a room from a low oblique angle
- **THEN** its label is a billboard facing the camera, not a plane lying in the ceiling

#### Scenario: Label behind a wall

- **WHEN** a wall lies between the camera and a room's label
- **THEN** the label is still drawn in front of the wall

### Requirement: Plan style

Interactively, the viewer SHALL use a plan style by default:

- each shown storey's room fills and door swings as its floor, at its own level, hiding the storeys below;
- wall tops, the wall's own sill faces and every face of an external sill board in the plan's
  charcoal, unlit;
- the plan's wall pieces, door gaps — a sliding door's gap carrying its leaf lines and a rolling
  door's gap its curtain line and guide blocks, which lie inside the opening — and window symbols 5 mm above the flat wall tops;
- the topmost shown storey's room names and areas as camera-facing labels, and its dimensions on a plane, at its ceiling, with no lower storey's labels drawn;
- a white background and no grid.

`?style=<id>` SHALL force any of the viewer's styles (see _Viewer styles_), and the **Style**
selector SHALL change it at any time.

#### Scenario: Top view

- **WHEN** the interactive viewer shows the top view
- **THEN** it reads like the plan drawing of the topmost shown storey without cutting the model

#### Scenario: Upper storey alone

- **WHEN** only an upper storey is shown in the top view
- **THEN** its own room fills are the floor, at its own elevation

#### Scenario: Labels of a hidden storey

- **WHEN** a storey is hidden by `?storeys=`
- **THEN** its room names, areas and dimensions are hidden with it

#### Scenario: External sill in plan style

- **WHEN** the top view shows a wall with an external sill
- **THEN** the wall's top and the whole board are charcoal, one block

#### Scenario: Sliding door in the top view

- **WHEN** the top view shows a storey with a sliding door
- **THEN** its opening reads as leaf lines in tracks, not a bare gap, because the wall-top gap
  carries them

#### Scenario: Rolling door in the top view

- **WHEN** the top view shows a storey with a rolling door
- **THEN** its opening reads as a curtain line with guide blocks, not a bare gap, because the
  wall-top gap carries them

### Requirement: Plan and 3D agree

The test suite SHALL build each model and, for every storey whose walls are all flat-topped and
span at least 2 m in both plan directions, render the viewer's top view with only that storey shown
and compare it with that storey's plan in overlapping 500 mm tiles. Pixels are classified as wall,
room fill or paper. A tile SHALL fail above 10% mismatch, and failures SHALL be reported in metres
from the outer walls' south-west corner.

#### Scenario: Room outline on a wall centreline

- **WHEN** a room outline runs to a wall's centreline instead of its face
- **THEN** the plan-versus-3D test fails on the affected tiles

#### Scenario: Two storeys with different layouts

- **WHEN** a model's storeys have different wall layouts
- **THEN** each storey's plan is compared against the top view of that storey alone, and both pass

#### Scenario: Storey with a pitched wall

- **WHEN** a storey has a pitched (gable) wall
- **THEN** the cut-poché plan-versus-3D comparison skips that storey, because a sloped top's cut
  footprint differs from its top projection (a top-view comparison is a follow-up)

#### Scenario: Storey with walls too small to align on

- **WHEN** a storey's walls span less than 2 m in either plan direction, such as a half-landing storey framed by a 1.4 m extension or by one wall
- **THEN** the comparison skips that storey, because it aligns the two pictures on the walls' extent and those walls give it too few wall pixels per row or column to find it

### Requirement: Ground presentation

The viewer SHALL recognise a ground slab's material as ground, a paving slab's as paving, a grass
slab's as grass, and a soil slab's as soil, not as a wall or concrete slab, and present each in its
own colour in both plan style and 3D. In plan style each SHALL read as a floor fill like other
slabs, and their colours SHALL NOT disturb the plan-versus-3D comparison.

#### Scenario: Ground in 3D

- **WHEN** the viewer shows a ground slab in 3D or `?style=ifc`
- **THEN** its top face appears in the ground colour

#### Scenario: Ground in plan style

- **WHEN** the viewer shows a ground slab in plan style
- **THEN** the ground reads as a floor fill and the plan-versus-3D comparison is unchanged

#### Scenario: Paving in 3D

- **WHEN** the viewer shows a paving slab in 3D or `?style=ifc`
- **THEN** its top face appears in the paving colour

#### Scenario: Paving in plan style

- **WHEN** the viewer shows a paving slab in plan style
- **THEN** the paving reads as a floor fill in the plan's paving colour, and the plan-versus-3D comparison is unchanged

#### Scenario: Grass in 3D

- **WHEN** the viewer shows a grass slab in 3D or `?style=ifc`
- **THEN** its top face appears in the grass colour

#### Scenario: Grass in plan style

- **WHEN** the viewer shows a grass slab in plan style
- **THEN** the grass reads as a floor fill in the plan's grass colour, and the plan-versus-3D comparison is unchanged

#### Scenario: Soil in 3D

- **WHEN** the viewer shows a soil slab in 3D or `?style=ifc`
- **THEN** its top face appears in the soil colour

#### Scenario: Soil in plan style

- **WHEN** the viewer shows a soil slab in plan style
- **THEN** the soil reads as a floor fill in the plan's soil colour, and the plan-versus-3D comparison is unchanged

### Requirement: Custom camera

`?camera=px,py,pz,tx,ty,tz[,zoom]` SHALL place a camera at p looking at t, in scene metres. It SHALL be
perspective, or orthographic with `?proj=ortho`, when the optional zoom SHALL set its zoom, 1 when
omitted. A `camera` with an empty or non-numeric part SHALL fail visibly, not read as zero.

#### Scenario: Camera parameter

- **WHEN** the viewer is opened with a `camera` parameter
- **THEN** the view starts from that position and target

#### Scenario: Six numbers are perspective

- **WHEN** the viewer is opened with `?camera=` and six numbers, and no `proj`
- **THEN** the camera is perspective at that position and target, as before

#### Scenario: Orthographic camera

- **WHEN** the viewer is opened with `?camera=px,py,pz,tx,ty,tz,0.5&proj=ortho`
- **THEN** the camera is orthographic, at that position and target, with zoom 0.5

#### Scenario: A truncated camera

- **WHEN** the viewer is opened with `?camera=1,2,3,,5,6`
- **THEN** it reports an error and does not open the model at a camera with a zero coordinate

### Requirement: Static serving is confined

The viewer dev server SHALL only serve files that resolve inside the configured output directory or
the web-ifc package directory. A request that resolves outside them SHALL be rejected with 404.

#### Scenario: Path traversal

- **WHEN** a request path encodes `..` and resolves into a sibling directory
- **THEN** the server returns 404 instead of the file

### Requirement: Requested view is validated

The viewer SHALL accept only the camera views it offers for `?view=`: the plan corners `sw`, `se`,
`ne` and `nw`, the true-north snaps `n`, `e`, `s` and `w`, the flat elevations `front`, `back`,
`left` and `right`, and `top`. Any other value SHALL fall back to `top` instead of failing to
render.

#### Scenario: Unknown view

- **WHEN** the viewer is opened with `?view=sideways`
- **THEN** it shows the top view

#### Scenario: Every offered view

- **WHEN** the viewer is opened with any of the offered views in `?view=`
- **THEN** it shows that view

### Requirement: Viewer reloads on rebuild

The viewer dev server SHALL notify open viewers of the rebuilt IFC's model name when an IFC in the output directory is added or changed, including by atomic rename. An on-screen model SHALL be fetched with its building and constraints JSON, converted and swapped in without navigating, holding the previous picture until complete and keeping the camera, projection and framing; in walk mode it SHALL end walk first. Measurements SHALL be cleared.

#### Scenario: Rebuilt IFC renamed into place

- **WHEN** `build` atomically renames a new IFC over the one on screen
- **THEN** the viewer shows the new model in the same session, without navigating the page

#### Scenario: Camera stays put

- **WHEN** the user has moved the camera away from its URL pose, is not walking, and the shown model is rebuilt
- **THEN** the camera position, target and projection are exactly as they were

#### Scenario: Storeys carry over

- **WHEN** only the ground storey is shown and the shown model is rebuilt
- **THEN** only the ground storey is drawn and `?storeys=` is unchanged, as on a revision switch

#### Scenario: Sidecars refresh

- **WHEN** a rebuilt model's building or constraints JSON has changed
- **THEN** labels, dimensions, constraint labels and the changes panel use the new JSON

#### Scenario: No flicker

- **WHEN** a rebuilt shown model is loading
- **THEN** every frame drawn shows either the previous model or the finished new one

#### Scenario: Measurements cleared

- **WHEN** a measurement exists and its model is rebuilt
- **THEN** every measurement and any pending point are removed, as on a model change

#### Scenario: Walk mode ends

- **WHEN** walk mode is active and the shown model is rebuilt
- **THEN** walk mode ends, restoring the pre-walk view, and the rebuilt model is drawn

### Requirement: Model names are rendered as text

The viewer SHALL treat model and revision names from `/models.json` as text when building the model
picker and revision tree, so a file name containing markup is displayed literally.

#### Scenario: Markup in a file name

- **WHEN** `out/` contains an IFC whose name contains `<b>`
- **THEN** the picker and tree show that text and do not create a bold element

### Requirement: Walk-mode entry

The viewer SHALL enter first-person walk mode from a First Person switch, which SHALL start off, or
from `?walk=1`. Turning the switch on SHALL keep the camera's position and direction. Opening the
viewer with `?walk=1` SHALL use a perspective camera at 1.6 m above the lowest shown storey's floor,
at the shown geometry's footprint centre, facing plan north. When the URL enters the mode without a
click, the viewer SHALL show a click-to-look prompt and request pointer lock on the next click.

#### Scenario: First Person switch

- **WHEN** the user turns First Person on
- **THEN** the camera stays where it is, switches to perspective and requests pointer lock

#### Scenario: URL entry

- **WHEN** the viewer is opened with `?walk=1`
- **THEN** it starts at the entry pose with the click-to-look prompt showing, and the first click requests pointer lock

#### Scenario: Missing building JSON

- **WHEN** `?walk=1` is opened with no building JSON
- **THEN** the entry pose is 1.6 m above the IFC's lowest point at its footprint centre

#### Scenario: Lowest storey hidden

- **WHEN** the ground storey is hidden and `?walk=1` is opened
- **THEN** the entry pose stands 1.6 m above the lowest storey still shown

### Requirement: Walk controls

In first-person mode, pointer-lock mouse movement SHALL look around. W/S and the up/down arrow keys
SHALL move along the full look direction, including pitch; A/D and the left/right arrow keys SHALL
strafe across it; Q/E SHALL move down and up in world space. Movement SHALL NOT be blocked by walls,
floors or other geometry, and the camera SHALL NOT be held at a fixed eye height.

#### Scenario: Mouse look

- **WHEN** the pointer is locked and the user moves the mouse
- **THEN** the view turns without moving the camera position

#### Scenario: Keyboard movement

- **WHEN** W, S, A, D, an arrow key, Q or E is held
- **THEN** the camera moves in the corresponding direction at its fixed movement speed

#### Scenario: Looking up and moving forward

- **WHEN** the camera is pitched upwards and W is held
- **THEN** the camera rises as it moves forward

#### Scenario: Vertical movement

- **WHEN** Q or E is held
- **THEN** the camera moves down or up in world space

#### Scenario: Moving through geometry

- **WHEN** the camera moves into a wall or floor
- **THEN** it passes through without stopping

#### Scenario: Pointer lock refused

- **WHEN** the browser refuses the pointer-lock request
- **THEN** walk mode stays active, the click-to-look prompt remains, and keyboard movement still works

### Requirement: Leaving walk mode

Walk mode SHALL end on Escape, on pointer-lock release, when another view is chosen, when the First
Person switch is turned off, or when the model changes. Ending it SHALL keep the camera's position
and direction and hand it back to orbit navigation.

#### Scenario: Escape

- **WHEN** the user presses Escape in walk mode
- **THEN** pointer lock is released and the camera stays where it is under orbit navigation

#### Scenario: View change

- **WHEN** the user chooses a view or another model while walking
- **THEN** walk mode ends before the new view loads

#### Scenario: First Person switched off

- **WHEN** the user turns the First Person switch off
- **THEN** walk mode ends and the camera stays where it is

### Requirement: Snapshots ignore walk mode

The viewer SHALL ignore walk mode in snapshots. With `?snapshot=1`, no walk prompt, input handling or camera change SHALL occur, even when `?walk=1` is present, so 3D snapshots stay deterministic.

#### Scenario: Snapshot with walk parameter

- **WHEN** the viewer is opened with `?snapshot=1&walk=1`
- **THEN** it uses the requested snapshot camera and shows no walk prompt or walk-mode input

### Requirement: Measure mode

The viewer SHALL provide a **Measure** button that toggles measure mode and `?measure=1` that starts it on at load. Measure mode SHALL start off, and snapshots SHALL ignore the parameter. Measure mode and walk mode SHALL be mutually exclusive: entering either SHALL leave the other.

#### Scenario: Measure button on

- **WHEN** the user presses **Measure**
- **THEN** measure mode turns on and the button shows it is active

#### Scenario: Measure button off

- **WHEN** the user presses **Measure** while measure mode is on
- **THEN** measure mode turns off and any pending point is cancelled

#### Scenario: URL entry

- **WHEN** the viewer is opened with `?measure=1`
- **THEN** it starts in measure mode

#### Scenario: Default

- **WHEN** the viewer is opened without `measure` in the URL
- **THEN** measure mode is off, clicks do nothing and drags navigate the view as before

#### Scenario: Snapshot

- **WHEN** the viewer is opened with `?snapshot=1&measure=1`
- **THEN** measure mode is off, no measure hint or list is shown and no clicks measure

#### Scenario: Walk and measure are exclusive

- **WHEN** the user enters walk mode while measure mode is on, or enters measure mode while walking
- **THEN** the other mode ends first

#### Scenario: Both URL parameters

- **WHEN** the viewer is opened with `?walk=1&measure=1`
- **THEN** walk mode starts and measure mode is off

#### Scenario: Model change does not re-enable the URL mode

- **WHEN** the user turns measure mode off and then selects another model
- **THEN** measure mode stays off

### Requirement: Picking and snapping

The viewer SHALL pick a measurement point only from a click or tap on model geometry that does not drag. It SHALL snap to the nearest corner or edge within snapping range, preferring a corner on an equal-distance tie, and otherwise use the exact face point. A click that arrives while a pick is being resolved SHALL become the next candidate, not be discarded.

#### Scenario: Corner snap

- **WHEN** the user clicks within snapping range of a corner
- **THEN** the measurement point is the corner, not the face point under the cursor

#### Scenario: Edge snap

- **WHEN** the user clicks within snapping range of an edge but not a corner
- **THEN** the measurement point lies on that edge

#### Scenario: Nearest snap wins

- **WHEN** a corner and an edge are both within snapping range
- **THEN** the nearer one is used, and the corner wins only when they are equally near

#### Scenario: Face fallback

- **WHEN** the user clicks away from any corner or edge
- **THEN** the measurement point is the exact point where the ray meets the face

#### Scenario: Drag adds no point

- **WHEN** the pointer moves beyond the click threshold before release
- **THEN** no measurement point is added and the drag still pans or orbits as before

#### Scenario: Off the model

- **WHEN** the user clicks where no model geometry is under the pointer
- **THEN** no measurement point is added

#### Scenario: Touch tap

- **WHEN** the user taps the model with one finger without moving
- **THEN** a measurement point is picked

#### Scenario: Click during a pick is kept

- **WHEN** the user clicks again before the first pick has resolved
- **THEN** that click becomes the next point once the first pick completes

### Requirement: Axis-aligned second point

After the first point is picked, the viewer SHALL project the second pick onto the nearest axis line through the first point (scene X, Y or Z), so the measurement has exactly one non-zero component. Ties SHALL prefer X, then Z, then Y.

#### Scenario: Plan span along X

- **WHEN** the second pick is mostly east or west of the first point
- **THEN** the measurement runs along X and its two endpoints share Y and Z

#### Scenario: Plan span along Z

- **WHEN** the second pick is mostly north or south of the first point
- **THEN** the measurement runs along Z and its two endpoints share X and Y

#### Scenario: Vertical span

- **WHEN** the second pick is mostly above or below the first point
- **THEN** the measurement runs vertically and its two endpoints share X and Z

#### Scenario: Axis tie

- **WHEN** two axes are equally far from the second pick
- **THEN** X wins over Z and Z wins over Y

### Requirement: Creating and keeping measurements

Each pair of picks SHALL create a numbered measurement and keep it in a list in pick order. A later pair SHALL add another measurement without removing earlier ones. Completed measurements SHALL stay visible after measure mode is turned off.

#### Scenario: First measurement

- **WHEN** the user picks two points in measure mode
- **THEN** one measurement appears in the list

#### Scenario: More measurements

- **WHEN** the user picks another two points
- **THEN** a second measurement is added and the first remains visible

#### Scenario: Pending point

- **WHEN** only one point has been picked
- **THEN** no measurement exists yet and the picked point is marked

#### Scenario: Mode off

- **WHEN** the user turns measure mode off
- **THEN** completed measurements remain visible

### Requirement: Measurement list

The viewer SHALL show a measurement list with one row per completed measurement, in pick order, giving its number and its straight-line, horizontal and vertical distances. The list SHALL update when measurements are added or cleared, SHALL remain visible when there are measurements even if measure mode is off, and SHALL be hidden in snapshots.

#### Scenario: List rows

- **WHEN** two measurements exist
- **THEN** the list shows M1 and M2 with all three distances for each

#### Scenario: List updates

- **WHEN** a measurement is added or Clear is pressed
- **THEN** the list gains or loses the corresponding row

#### Scenario: List with the mode off

- **WHEN** measure mode is turned off while measurements exist
- **THEN** the measurement list stays visible

#### Scenario: List in a snapshot

- **WHEN** the viewer is opened with `?snapshot=1`
- **THEN** no measurement list is shown

### Requirement: Measurement readout

Each measurement SHALL draw a solid line between its two points, a marker at each point, and a camera-facing label at the midpoint. These SHALL draw above the model and the viewer's other overlays, so a wall, floor or storey above never hides a measurement. The label SHALL state the straight-line distance, the horizontal plan distance and the vertical difference, in millimetres rounded to the nearest millimetre.

#### Scenario: Distances in three dimensions

- **WHEN** two picked points differ both horizontally and vertically
- **THEN** the label shows the straight-line, horizontal and vertical distances in millimetres

#### Scenario: Level points

- **WHEN** both picked points are at the same height
- **THEN** the vertical difference is 0 mm and the straight-line distance equals the horizontal distance

#### Scenario: Rounding

- **WHEN** a distance is not a whole number of millimetres
- **THEN** it is shown rounded to the nearest millimetre

#### Scenario: Readable in front of the model

- **WHEN** the viewer is in the Top view or a 3D view and the measurement is in front of the model
- **THEN** the line, markers and label are legible against the model, and the label faces the camera

#### Scenario: Occluded across storeys

- **WHEN** a wall, floor or storey above is between the camera and a measurement
- **THEN** the geometry hides the measurement instead of the measurement drawing through it

### Requirement: Clearing and cancelling

The viewer SHALL provide a **Clear** control that removes every measurement and any pending point, and it SHALL be available whenever either exists. Escape SHALL cancel a pending point and, when none is pending, leave measure mode. Turning measure mode off SHALL cancel a pending point but keep completed measurements.

#### Scenario: Clear with measurements

- **WHEN** the user presses **Clear** while measurements exist
- **THEN** every measurement and any pending point are removed

#### Scenario: Clear with only a pending point

- **WHEN** the user presses **Clear** after one pick
- **THEN** the pending point is removed and the list stays empty

#### Scenario: Escape with a pending point

- **WHEN** the user presses Escape with a point picked but no measurement yet
- **THEN** the pending point is removed and measure mode stays on

#### Scenario: Escape with nothing pending

- **WHEN** the user presses Escape in measure mode with no pending point
- **THEN** measure mode ends

#### Scenario: Measure mode off with a pending point

- **WHEN** the user turns measure mode off after one pick
- **THEN** the pending point is removed and completed measurements remain

### Requirement: Measurements follow their model

Changing the model SHALL remove every measurement and any pending point. Choosing another revision counts as changing the model. Entering walk mode SHALL also remove them. Changing the camera view SHALL NOT remove them.

#### Scenario: Model change

- **WHEN** the user selects another model
- **THEN** every measurement and any pending point are removed

#### Scenario: Revision change

- **WHEN** the user chooses another revision of the same model
- **THEN** every measurement and any pending point are removed

#### Scenario: Walk mode

- **WHEN** the user enters walk mode
- **THEN** every measurement and any pending point are removed

#### Scenario: View change

- **WHEN** the user chooses another camera view
- **THEN** the measurements stay and stay aligned with the model

### Requirement: Ephemeral measurements

Measurements SHALL exist only in the viewer session. They SHALL NOT be written to the building JSON, constraints JSON, JSON Schema, IFC or 3D snapshots.

#### Scenario: Generated outputs unchanged

- **WHEN** the user takes measurements in the viewer and the pipeline is built or rendered
- **THEN** no generated file or snapshot contains a measurement

### Requirement: Constraint labels

When constraints are shown, the viewer SHALL read `out/<name>.constraints.json` when present and
draw each constraint as a red camera-facing label showing its id and required distance, at the
midpoint of the span its measurement covers, on its storey, legible over the model in the Top and
3D views. A missing constraints file SHALL leave the rest of the viewer unchanged.

#### Scenario: Constraint label in the Top view

- **WHEN** the viewer shows a model with constraints and constraints are shown
- **THEN** each constraint's id and distance appear in red at the midpoint of its measured span

#### Scenario: Constraint label in a 3D view

- **WHEN** the viewer is in a corner view with constraints shown
- **THEN** the constraint labels face the camera and are drawn over the model

#### Scenario: No constraints JSON

- **WHEN** `out/<name>.constraints.json` is absent
- **THEN** the viewer shows the model and room labels with no constraint labels

### Requirement: Constraint lines

While constraints are shown, the viewer SHALL use a thick red dotted line to show the span each
measurement covers: between the two points, along x or y, or projected along the wall, at the same
height as its label. Lines SHALL be drawn over the model and SHALL follow the constraints setting.

#### Scenario: Dotted line in the Top view

- **WHEN** the viewer shows a model with constraints and constraints are shown
- **THEN** each measurement's span is drawn as a thick red dotted line

#### Scenario: Dotted line in a 3D view

- **WHEN** the viewer is in a corner view with constraints shown
- **THEN** the dotted lines remain visible over the model

### Requirement: Constraint visibility

Constraint labels and lines SHALL follow the **Show Constraints** switch and `?constraints=0|1`,
independently of the **Room Labels** switch and `?labels=0|1`. They SHALL be hidden by default,
interactively and in rendered snapshots, and SHALL show only when the switch is on or
`?constraints=1` is given. They SHALL follow the room labels' storey rule: only the topmost shown
storey's constraints are drawn, and hiding their storey hides them.

#### Scenario: Default

- **WHEN** the viewer opens with no `constraints` override
- **THEN** no constraint labels or lines are drawn

#### Scenario: Constraints toggle

- **WHEN** the user turns **Show Constraints** on, or opens the viewer with `?constraints=1`
- **THEN** the constraint labels and lines appear

#### Scenario: Constraints off

- **WHEN** the user turns **Show Constraints** off, or opens the viewer with `?constraints=0`
- **THEN** no constraint labels or lines are drawn

#### Scenario: Labels toggle leaves constraints alone

- **WHEN** constraints are on and the user turns room labels off, or opens the viewer with `?labels=0`
- **THEN** the constraint labels and lines remain visible

#### Scenario: Lower storey's constraints

- **WHEN** constraints are on and more than one storey is shown
- **THEN** only the topmost shown storey's constraint labels and lines are drawn

#### Scenario: Snapshot

- **WHEN** the viewer is opened with `?snapshot=1` and no `constraints` override
- **THEN** no constraint labels or lines are drawn

### Requirement: Stair readability presentation

The viewer SHALL recolour stair solids so the steps read from above, in every mode including
snapshots and `?style=ifc`: upward faces alternate the floor cream with a darker cream, vertical
faces take the wall colour, and an edge outline reads the nosings. The recolour SHALL NOT change the
base material colour. Banding SHALL use one riser height per model, taken from the stair with the
largest riser: a model whose stairs differ in riser height SHALL band every stair on that height.

#### Scenario: Steps read from above

- **WHEN** the viewer shows a stair from the Top view, in any style or snapshot
- **THEN** alternate treads shade cream / darker cream, banded on the shared riser height, and the
  nosings read as edges

#### Scenario: Two stairs with different risers

- **WHEN** a model has two stairs with different riser heights, such as the main stair and the front
  steps
- **THEN** both band on the largest riser height, the documented shared-riser limitation

#### Scenario: Snapshots keep the readability presentation

- **WHEN** `render` writes a model's 3D snapshots
- **THEN** the stair appears in its cream readability presentation, not the base IFC colour

### Requirement: Storey visibility

`?storeys=` SHALL take a comma-separated list of storey ids and show only those storeys. Omitting it
SHALL show every storey, as today. An id that names no storey SHALL be ignored, with a note in the
status line, rather than failing to render. Hiding a storey SHALL hide everything the IFC contains
or aggregates in it, and the drawings and labels made for it.

#### Scenario: One storey of two

- **WHEN** the viewer is opened with `?storeys=storey-ground` on a two-storey model
- **THEN** only the ground storey's walls, openings, slabs, rooms and stairs are drawn, with its labels

#### Scenario: Unknown storey id

- **WHEN** `?storeys=` names an id that is not a storey of the model
- **THEN** every storey is shown and the status line names the id that was not found

#### Scenario: Omitted

- **WHEN** the URL has no `storeys` parameter
- **THEN** every storey is shown

### Requirement: Storey selector

The viewer SHALL offer a vertical slider of the storeys, lowest first, one notch each and the highest
at the top. Choosing one SHALL show it and every storey below, hiding those above, without moving the
camera. The selection SHALL be written to `?storeys=` as the ids it shows, and the topmost storey
SHALL clear the parameter. A `?storeys=` set that is not a floor's prefix SHALL show a custom value
until a floor is chosen. The slider SHALL be shown for every model, disabled with one storey.

#### Scenario: Choosing a floor

- **WHEN** the viewer shows a two-storey model and the user chooses the ground storey
- **THEN** only the ground storey is drawn, with its labels and floor

#### Scenario: Everything below

- **WHEN** the user chooses the topmost storey
- **THEN** every storey is drawn, the URL has no `storeys` parameter, and the camera has not moved

#### Scenario: Camera stays put

- **WHEN** the user changes the selection
- **THEN** the camera, projection and framing stay exactly as they were, and only the drawn storeys differ

#### Scenario: Shared view

- **WHEN** the viewer is opened with `?storeys=storey-ground,storey-first-floor`
- **THEN** the selector shows the first floor and both storeys are drawn

#### Scenario: Another floor chosen mid-change

- **WHEN** the user chooses a second floor before the first change has finished
- **THEN** the viewer eases from where it is to the second floor, and it ends exactly as if that floor had been chosen alone

#### Scenario: With Transparency

- **WHEN** Transparency is on and the user chooses another floor
- **THEN** the floor change is swept as usual, with the entering and leaving storeys fading to and from the see-through opacity

#### Scenario: Upper storey alone

- **WHEN** the viewer is opened with `?storeys=` naming only an upper storey
- **THEN** that storey alone is drawn and the selector shows a custom value

#### Scenario: Single storey

- **WHEN** the shown model has a single storey
- **THEN** the selector shows that storey and is disabled

### Requirement: Storey keyboard shortcut

Arrow Up SHALL show the next storey above the highest storey now shown, and Arrow Down SHALL hide the highest storey now shown, each with the same effect as choosing the resulting floor in the storey selector. The Roof notch SHALL count as the notch above the topmost storey: Arrow Up from the topmost storey SHALL choose it, and Arrow Down from it SHALL choose the topmost storey. Neither key SHALL wrap: Arrow Up at the top notch, and Arrow Down with only the lowest storey shown, SHALL do nothing.

#### Scenario: Step up

- **WHEN** a two-storey model shows only its ground storey and the user presses Arrow Up
- **THEN** both storeys are drawn, the selector shows the upper storey, the URL has no `storeys` parameter, and the camera has not moved

#### Scenario: Step down

- **WHEN** every storey of a two-storey model is shown and the user presses Arrow Down
- **THEN** only the ground storey is drawn, the selector shows it, `?storeys=` names it, and the camera has not moved

#### Scenario: No wrap at the top

- **WHEN** a model without a roof shows its topmost storey and the user presses Arrow Up
- **THEN** nothing changes

#### Scenario: Up to the roof

- **WHEN** a model with a roof shows its topmost storey and the user presses Arrow Up
- **THEN** the Roof notch is chosen and the roof is drawn; a further Arrow Up does nothing

#### Scenario: Down from the roof

- **WHEN** the Roof notch is chosen and the user presses Arrow Down
- **THEN** the topmost storey is chosen and the roofs over it are hidden

#### Scenario: No wrap at the bottom

- **WHEN** only the lowest storey is shown and the user presses Arrow Down
- **THEN** nothing changes

#### Scenario: Custom selection

- **WHEN** `?storeys=` shows a set no floor's prefix describes and the user presses Arrow Up or Arrow Down
- **THEN** the step starts from the highest storey shown, and the result is a floor's prefix

### Requirement: Storey shortcut scope

The storey shortcut SHALL be ignored in first-person mode, where the arrows move the camera, with Ctrl, Alt, Meta or Shift held, for a single-storey model, in snapshot mode, and while a text field, a select or a textarea has focus. While the storey selector has focus the shortcut SHALL still step it, and the browser's own arrow-key handling for it SHALL NOT also act. The selector's tooltip SHALL name the keys.

#### Scenario: Walk mode

- **WHEN** first-person mode is active and the user presses Arrow Up or Arrow Down
- **THEN** the camera moves and the storey selection does not change

#### Scenario: Single storey

- **WHEN** the model has one storey and the user presses Arrow Up or Arrow Down
- **THEN** nothing changes

#### Scenario: Held key

- **WHEN** the user holds Arrow Down on a three-storey model
- **THEN** the selection keeps stepping down at the auto-repeat rate until the key is released or the lowest storey is shown

#### Scenario: Selector focused

- **WHEN** the user has just chosen a floor from the selector, which keeps focus, and presses Arrow Down
- **THEN** the selector steps down exactly one floor

#### Scenario: Other control focused

- **WHEN** the model selector has focus and the user presses Arrow Up
- **THEN** the storey selection does not change

#### Scenario: Modifier held

- **WHEN** the user presses Shift+Arrow Up
- **THEN** the storey selection does not change

### Requirement: Floors stack occlusively

In plan style each shown storey's floor SHALL be its own room fills and door swings, at that
storey's level, drawn so that it hides everything below it. A slab's top SHALL NOT be drawn; its
underside SHALL be the ceiling of the storey below, and its exposed edges SHALL be drawn so a floor
reads as the structure's thickness. The lower storey's walls SHALL stop at the slab's underside, so
the slab sits on them and its edge forms the floor-structure band at the facade.

#### Scenario: Whole building from a corner

- **WHEN** every storey of a two-storey model is shown in a corner view
- **THEN** the upper storey's floor and walls hide the ground floor behind and beneath them

#### Scenario: Whole building from above

- **WHEN** every storey is shown in the top view
- **THEN** the topmost storey's room fills are the floor, and no lower storey shows through them

#### Scenario: Slab edges from outside

- **WHEN** a two-storey model is shown in plan style from outside
- **THEN** the slab's exposed edge reads as the floor-structure band between storeys, with walls above and below it

#### Scenario: Exposed floor edge

- **WHEN** a storey's floor is shown in plan style around an open stairwell
- **THEN** the slab's exposed edge shows the floor structure's thickness, not a paper-thin plane

#### Scenario: Looking up from inside

- **WHEN** walk mode stands on the ground floor of a two-storey model
- **THEN** the first floor's slab underside is the ceiling, and its fills do not bleed through it

### Requirement: Ids toggle

The viewer SHALL provide a **Show IDs on Hover** switch that toggles hover identification, and `?ids=0|1` SHALL
set it at load. Hover identification SHALL start off. Snapshots SHALL ignore the switch and the
parameter.

#### Scenario: Ids button on

- **WHEN** the user turns **Show IDs on Hover** on
- **THEN** hover identification turns on and the switch shows it is on

#### Scenario: Ids button off

- **WHEN** the user turns **Show IDs on Hover** off while hover identification is on
- **THEN** hover identification turns off and any tooltip is hidden

#### Scenario: URL entry

- **WHEN** the viewer is opened with `?ids=1`
- **THEN** hover identification starts on

#### Scenario: Default

- **WHEN** the viewer is opened without `ids` in the URL
- **THEN** hover identification is off and hovering shows no tooltip

#### Scenario: Model change does not re-enable the URL parameter

- **WHEN** the user turns hover identification off and then selects another model, with `?ids=1` in the URL
- **THEN** hover identification stays off

#### Scenario: Snapshot

- **WHEN** the viewer is opened with `?snapshot=1&ids=1`
- **THEN** no tooltip or Ids control is shown and the snapshot is unchanged

### Requirement: Hover identification

While hover identification is on, the viewer SHALL show a label at the hovered point when the
pointer is over an element's geometry, stating the element's model id, and its name when it has
one distinct from the id, in the constraint label's haloed camera-facing style, drawn above the
model and the viewer's other overlays like the measurement readout. The label SHALL follow the
pointer, name the element currently under it, and hide when the pointer is over no model
geometry.

#### Scenario: Hover a wall

- **WHEN** the pointer rests over a wall with hover identification on
- **THEN** a haloed label at the hovered point shows that wall's model id

#### Scenario: Element with a name

- **WHEN** the pointer rests over an element whose name differs from its id
- **THEN** the tooltip shows both the id and the name

#### Scenario: Off the model

- **WHEN** the pointer moves off all model geometry
- **THEN** the label hides

#### Scenario: Moving between elements

- **WHEN** the pointer moves from one element to another
- **THEN** the label updates to the element now under the pointer

#### Scenario: Model change

- **WHEN** the user selects another model while a label is showing
- **THEN** the label hides until the pointer identifies an element of the new model

#### Scenario: Drag hides the label

- **WHEN** the pointer moves with a button down while hover identification is on
- **THEN** the label hides, and returns when the pointer next rests over an element

#### Scenario: View change

- **WHEN** the user chooses another camera view while a label is showing
- **THEN** the label hides while the camera moves and names the element under the pointer again once it settles

### Requirement: Hover is passive

Hover identification SHALL NOT capture clicks or change navigation. With hover identification on,
drags SHALL pan or orbit as before, and clicks in measure mode SHALL still pick measurement
points.

#### Scenario: Drag with Ids on

- **WHEN** the user drags to pan or orbit with hover identification on
- **THEN** the view navigates as it does with hover identification off

#### Scenario: Measure with Ids on

- **WHEN** the user clicks two points in measure mode with hover identification on
- **THEN** the measurement is created as usual and the tooltip does not block the picks

### Requirement: Hover follows shown storeys

The tooltip SHALL name only elements the current storey selection shows. Hovering where a hidden
storey's elements lie SHALL identify the visible element under the pointer, or nothing.

#### Scenario: Hidden storey

- **WHEN** the storey selector hides a storey and the pointer rests where one of its walls would be
- **THEN** the tooltip names a shown element under the pointer, or no tooltip is shown

### Requirement: Hover inactive in walk mode

In first-person mode, the viewer SHALL show no hover tooltip. Leaving it SHALL restore hover
identification when it is on.

#### Scenario: Walking

- **WHEN** the user enters walk mode with hover identification on
- **THEN** no tooltip is shown while walking

#### Scenario: Leaving walk mode

- **WHEN** the user leaves walk mode with hover identification on
- **THEN** hovering the model shows tooltips again

### Requirement: Pitched wall plan overlay

The flat wall-piece overlay SHALL cover only flat-topped walls, as one plane per wall height laid
5 mm above that height's wall tops, so a taller wall's plane never floats above a shorter one. A
pitched wall's sloped top SHALL be painted charcoal by the wall-top shader's upward-face rule
instead of carrying a flat overlay.

#### Scenario: Pitched wall beside flat eaves walls

- **WHEN** a storey has a pitched gable wall alongside flat eaves walls in plan style
- **THEN** the gable's sloped top reads charcoal and the flat wall-piece overlay sits at the eaves walls' height, with no flat plane floating at the ridge

#### Scenario: Flat walls of different heights

- **WHEN** a storey has flat walls of different heights in plan style
- **THEN** each wall's poché overlay sits at its own top, with no plane floating above the shorter walls

#### Scenario: Steep pitched top beyond the upward-face rule

- **WHEN** a pitched wall's slope is steeper than the shader's upward-face threshold (about 45°)
- **THEN** its top stays lit rather than charcoal; painting steep pitched tops angle-independently is a follow-up

### Requirement: Railing presentation

The viewer SHALL recognise a railing's IFC colour as a railing and show it in that colour in 3D and
in plan style, as it shows other IFC geometry. The plan overlay SHALL NOT draw railings and SHALL
NOT change because of them. Railing pixels SHALL classify as neither wall, room nor paper in the
plan-versus-3D comparison, so the comparison skips them.

#### Scenario: Railing in 3D

- **WHEN** the viewer shows a model with railings in 3D or `?style=ifc`
- **THEN** the rail and its posts appear in the railing colour

#### Scenario: Railing in plan style

- **WHEN** the viewer shows a model with railings in plan style
- **THEN** the railing appears as IFC geometry in the railing colour and the plan overlay is unchanged

#### Scenario: Railing pixels are not compared

- **WHEN** the plan-versus-3D comparison sees the railing colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

### Requirement: Railing storey visibility

A railing SHALL be hidden when its storey is hidden, like the storey's other geometry.

#### Scenario: Hiding the railing's storey

- **WHEN** the street storey is hidden with `?storeys=` or the selector
- **THEN** its railings are hidden with it

#### Scenario: Showing the railing's storey

- **WHEN** the street storey is shown again
- **THEN** its railings are shown

### Requirement: Outlying railing framing

A railing outside the walls, slabs and rooms SHALL be included in the viewer's shown bounds for 3D
views and walk entry, so it is not cropped.

#### Scenario: Outlying railing in the view

- **WHEN** a model has a railing outside its walls, slabs and rooms
- **THEN** the 3D views and walk entry include the railing in the framed bounds

### Requirement: Plan overlays as geometry

In plan style the viewer SHALL draw the floor, wall-top and annotation overlays from their drawing
primitives as scene geometry, not as raster images of the drawing. Fills SHALL be flat and unlit in
the plan's colours, and strokes and dashes SHALL be as wide and as long as on the plan at its scale
(1 px = 10 mm). Text SHALL lie flat where the plan places it, at the plan's size and rotation.

#### Scenario: Sharp at close range

- **WHEN** the camera is brought close to a window symbol or a dimension line in plan style
- **THEN** its edges stay sharp, with no texel blur or stair-stepping from a raster image

#### Scenario: Plan and 3D still agree

- **WHEN** the plan-versus-3D comparison runs after this change
- **THEN** every storey it compares passes as before

#### Scenario: Floors still stack

- **WHEN** every storey is shown in the top view
- **THEN** the topmost storey's floor fills hide the storeys below, as _Floors stack occlusively_
  requires

### Requirement: Overlay textures stay small

No texture the viewer uploads for its overlays or labels SHALL exceed 1,048,576 texels (1024 × 1024
or equivalent). The texture memory SHALL depend on the amount of text, not on a storey's footprint.

#### Scenario: Loading the Elmstead model

- **WHEN** the viewer loads the Elmstead model in plan style with labels on
- **THEN** no uploaded texture exceeds the bound

#### Scenario: A larger footprint

- **WHEN** a storey's footprint grows and its text stays the same
- **THEN** the overlays' texture memory stays about the same

### Requirement: Model picker

The viewer SHALL offer a model picker that lists each built model once, including a model for which
only revisions have been built. Choosing a model SHALL show its base when it is built, or its first
revision when it is not, and SHALL frame the camera as a model change.

#### Scenario: Model with revisions

- **WHEN** `out/` holds `elmstead.ifc` and `elmstead@rear-extension.ifc`
- **THEN** the picker lists `elmstead` once and does not list `elmstead@rear-extension` as a model

#### Scenario: Only a revision built

- **WHEN** `out/` holds `elmstead@rear-extension.ifc` but no `elmstead.ifc`
- **THEN** the picker lists `elmstead`, and choosing it shows `rear-extension`

### Requirement: Revision tree

Beneath the model picker the viewer SHALL show the shown model's states as a tree: an Existing row
with the model's built top-level revisions as child rows, or no children when it has none. Each revision
row SHALL have a checkbox; Existing SHALL be shown as selected while none is checked. Model and revision
names SHALL be rendered as text. A model whose base is not built SHALL have its Existing row disabled.

#### Scenario: Model with revisions

- **WHEN** the viewer shows `elmstead` and `out/` holds `elmstead@rear-extension.ifc`
- **THEN** the tree shows `Existing` selected with `rear-extension` beneath it, unchecked

#### Scenario: Only a revision built

- **WHEN** `out/` holds `elmstead@rear-extension.ifc` but no `elmstead.ifc`
- **THEN** the tree shows `Existing` disabled, with `rear-extension` beneath it checked

### Requirement: Revision tree selection

Checking a revision row's checkbox SHALL add it to the stack, and unchecking it SHALL take it out;
choosing its name SHALL show it alone, as if every other were unchecked. Either switches
in place without moving the camera, as _Revision stack in the URL_ and _Nested revisions check their
parents_ say. Choosing Existing SHALL uncheck every revision, and SHALL be disabled when the base is
not built. A revision row SHALL be disabled when that revision is not built. A model with no
revisions SHALL show Existing alone, with no revision rows. Choosing a model SHALL clear the stack.

#### Scenario: Choosing a revision

- **WHEN** the viewer shows `elmstead` and the user checks the `rear-extension` row
- **THEN** the revision is drawn and the URL's `revisions` parameter is `rear-extension`

#### Scenario: Choosing a revision's name

- **WHEN** `rear-extension` and `porch` are checked and the user chooses the `rear-extension` row's name
- **THEN** `rear-extension` alone is checked and drawn, and the URL's `revisions` parameter is `rear-extension`

#### Scenario: Back to the existing building

- **WHEN** revisions are checked and the user chooses the `Existing` row
- **THEN** every revision is unchecked and the base model is drawn

#### Scenario: No revisions

- **WHEN** the shown model has no revisions in `out/`
- **THEN** the tree shows the Existing row alone, with no children

#### Scenario: Base not built

- **WHEN** only revisions of the shown model have been built
- **THEN** its Existing row is disabled and the first revision is checked

#### Scenario: Choosing a nested revision

- **WHEN** the viewer shows `elmstead@rear-extension` and the user checks the `roof-terrace` row beneath it
- **THEN** the nested revision is drawn on top of `rear-extension`, the camera has not moved, and the URL's `revisions` parameter is `rear-extension,rear-extension@roof-terrace`

#### Scenario: Another model

- **WHEN** revisions are checked and the user chooses another model in the picker
- **THEN** the stack is cleared and the URL has no `revisions`

### Requirement: Revision tree shows the selection

Opening a URL with `?revisions=` SHALL check those rows, with every row above each of them
expanded. The tree SHALL expand the rows above a revision when it is checked.

#### Scenario: Shared link

- **WHEN** the viewer is opened with `?model=elmstead&revisions=rear-extension`
- **THEN** the tree expands, checks `rear-extension`, and the revision is drawn

#### Scenario: Selection changes

- **WHEN** the tree is collapsed and the user applies a checked revision with the arrow keys
- **THEN** the tree expands and that revision's row is shown

#### Scenario: Shared link to a nested revision

- **WHEN** the viewer is opened with `?model=elmstead&revisions=rear-extension,rear-extension@roof-terrace`
- **THEN** `Existing` and `rear-extension` are expanded, both rows are checked, and the stack is drawn

### Requirement: Switching revisions keeps the view

Choosing another revision of the same model SHALL load it without moving the camera or changing the
projection. This SHALL hold even when the URL has `?camera=` or `?view=`, which apply only when a
model is first opened. The shown storeys and the Ids toggle SHALL carry over. The grid
SHALL lie at the new revision's ground level (see _Grids lie at the ground level_), and the
view buttons' framing SHALL follow its extent. Choosing a revision SHALL leave walk
mode, as choosing a model does. Choosing another model SHALL frame the camera as before.

#### Scenario: Camera stays put after orbiting

- **WHEN** the viewer was opened with `?view=sw`, the user then chose the top view, and then switches from "Existing" to a revision
- **THEN** the camera position, target and projection are exactly the top view's, not the south-west view's

#### Scenario: Camera parameter not re-applied

- **WHEN** the viewer was opened with `?camera=`, the user then orbited, and then switches revision
- **THEN** the camera stays where the user orbited to

#### Scenario: Storeys carry over

- **WHEN** only the ground storey is shown and the user switches revision
- **THEN** only the revision's ground storey is drawn and `?storeys=` is unchanged

#### Scenario: Larger revision

- **WHEN** a revision extends the footprint and the user then chooses a view button
- **THEN** the view frames the revision's whole extent

#### Scenario: Walk mode

- **WHEN** walk mode is active and the user chooses another revision in the revision tree
- **THEN** walk mode ends and the revision is drawn

#### Scenario: Another model

- **WHEN** the user chooses a different model in the model picker
- **THEN** the camera is framed on the new model as before

#### Scenario: Another ground level

- **WHEN** the user switches to a revision whose `groundLevel` differs from the model's
- **THEN** the grid lies at the revision's ground level, and the camera is as it was

### Requirement: Revision switches do not flicker

While another revision loads, the previous revision SHALL stay drawn, and the new one SHALL appear
only once it is complete, with its style, storeys and overlays applied, so no blank or partly drawn
frame shows in between.

#### Scenario: No flicker

- **WHEN** the user switches revision
- **THEN** every frame drawn shows either the previous revision or the finished new one

### Requirement: Revisions stay loaded

Each revision of the shown model, Existing included, SHALL stay loaded once it has been shown. Showing
it again SHALL NOT fetch or convert its IFC again, and SHALL draw exactly as when it was first
loaded. Choosing another model SHALL release the previous model's revisions. An IFC that has been
rebuilt SHALL be the exception: it SHALL be released, and fetched and converted again when next
shown.

#### Scenario: Flicking back

- **WHEN** the user switches from Existing to a revision and back, then to the revision again
- **THEN** neither IFC is fetched a second time, and each picture matches the first time it was drawn

#### Scenario: Another model

- **WHEN** the user chooses another model and then the first model again
- **THEN** the first model's IFC and its revisions' IFCs are fetched again as they are shown

#### Scenario: Rebuilt revision

- **WHEN** a revision's IFC is rebuilt and the user later chooses that revision
- **THEN** the rebuilt IFC is fetched and converted, not the copy loaded before the rebuild

### Requirement: Revision keyboard shortcut

Arrow Right and Arrow Left SHALL step through the stack of checked revisions, as _Stepping through
the stack_ says. The tooltips of the Existing row when there are revisions, and of the revision
rows, SHALL name the keys.

#### Scenario: Step to a revision

- **WHEN** `rear-extension` is checked, step is 0, and the user presses Arrow Right
- **THEN** `rear-extension` is applied and the camera has not moved

#### Scenario: Step back

- **WHEN** one revision is applied and the user presses Arrow Left
- **THEN** the existing building is drawn

#### Scenario: No wrap

- **WHEN** every checked revision is applied and the user presses Arrow Right
- **THEN** nothing changes

#### Scenario: Existing not built

- **WHEN** the base is not built, the first checked revision is applied, and the user presses Arrow Left
- **THEN** nothing changes, as Existing cannot be drawn alone

#### Scenario: Into a nested revision

- **WHEN** `rear-extension` and then `rear-extension@roof-terrace` are checked, only `rear-extension` is applied, and the user presses Arrow Right
- **THEN** `roof-terrace` is applied on top of it

#### Scenario: Out of a nested revision

- **WHEN** `porch`, `porch@bench` and `rear-extension` are checked in that order, all applied, and the user presses Arrow Left
- **THEN** `rear-extension` is lifted and `bench` is still applied

#### Scenario: Unbuilt parent skipped

- **WHEN** `out/` holds `elmstead` and `elmstead@rear-extension@roof-terrace` but not `elmstead@rear-extension`
- **THEN** `roof-terrace` cannot be checked, so Arrow Right does nothing

#### Scenario: Nothing checked

- **WHEN** no revision is checked and the user presses an arrow key
- **THEN** nothing changes

### Requirement: Revision shortcut scope

The revision shortcut SHALL be ignored where the storey shortcut is ignored, and for a model with no
revisions. It SHALL work while a row of the revision tree has focus, and SHALL leave a focused form
control, including the model picker, its own arrow keys.

#### Scenario: Storey selector focused

- **WHEN** the user has just chosen a floor, so the storey selector has focus, and presses Arrow Right
- **THEN** the next revision is drawn and the storey selection does not change

#### Scenario: Walk mode

- **WHEN** walk mode is active and the user presses Arrow Left or Arrow Right
- **THEN** the camera walks and the revision does not change

#### Scenario: Model picker focused

- **WHEN** the model picker has focus and the user presses an arrow key
- **THEN** the revision shortcut does not run and the picker keeps its own arrow keys

#### Scenario: No revisions

- **WHEN** the shown model has no revisions and the user presses Arrow Right
- **THEN** nothing changes

### Requirement: Diff mode

The viewer SHALL offer a **Revision Diff** switch, shown for every model and disabled while no
revision is shown, that toggles Diff mode. `?diff=1` SHALL turn it on at load, and turning it off
SHALL remove the parameter. The `D` key SHALL toggle it, ignored where the storey shortcut is
ignored, or when no revision is shown.

#### Scenario: Turning Diff on

- **WHEN** the viewer shows `elmstead@rear-extension` and the user turns **Revision Diff** on
- **THEN** Diff mode turns on, the switch shows it is on, and the URL has `diff=1`

#### Scenario: Existing building

- **WHEN** the viewer shows a base model
- **THEN** the **Revision Diff** switch is disabled and `D` does nothing

#### Scenario: Shared link

- **WHEN** the viewer is opened with `?model=elmstead@rear-extension&diff=1`
- **THEN** the revision is drawn in Diff mode

#### Scenario: Camera stays put

- **WHEN** Diff mode is turned on or off
- **THEN** the camera, projection and framing are exactly as they were

### Requirement: Diff mode draws only the changed part of an element

In Diff mode, a changed element with parts (see _A changed element's gained and lost parts_) SHALL be
drawn plain, with its gained part in the changed colour and its lost part as a removed ghost, clipped
from the element's own IFC meshes (the revision's, and the base's). An element without parts SHALL be
drawn whole. Parts SHALL follow their storey's visibility and stay solid under Transparency.

#### Scenario: Wall ends sooner

- **WHEN** a revision shortens a wall and Diff mode is on
- **THEN** the wall is plain and the stretch it lost is drawn as a red ghost where it was

#### Scenario: Wall extended

- **WHEN** a revision extends a wall 600 mm and Diff mode is on
- **THEN** only the new 600 mm of the wall is in the changed colour

#### Scenario: Roof plane with a notch

- **WHEN** a revision cuts a notch out of a roof plane and Diff mode is on
- **THEN** the plane is plain and the notch is drawn as a red ghost

#### Scenario: No parts

- **WHEN** a changed element has no parts, such as a wall whose covering changed
- **THEN** it is drawn whole in the changed colour

#### Scenario: Hidden storey

- **WHEN** a part's storey is hidden
- **THEN** the part is hidden with it

### Requirement: Diff colours

In Diff mode each added element SHALL be drawn in pale green (`#aceebb`) outlined in dark green
(`#1a7f37`), and each changed element in pale yellow (`#fae17d`) outlined in dark amber (`#9a6700`).
Glazing SHALL keep its transparency. Unchanged elements SHALL keep their normal colours.

#### Scenario: Added wall

- **WHEN** Diff mode is on and `wall-ext-north` is added by the revision
- **THEN** `wall-ext-north` is drawn pale green with a dark green outline along its edges

#### Scenario: Changed window

- **WHEN** Diff mode is on and a window is changed by the revision
- **THEN** the window is drawn pale yellow and see-through, with a dark amber outline

#### Scenario: Unchanged context

- **WHEN** Diff mode is on and Transparency is off
- **THEN** every unchanged element is drawn in its normal colours

#### Scenario: Diff off

- **WHEN** Diff mode is turned off
- **THEN** every element is drawn in its normal colours, with no outlines

### Requirement: Diff in the plan drawing

In Diff mode the plan-style drawing SHALL carry the diff, so it shows from above. Added and
changed walls SHALL be drawn in their status's dark colour; their window symbols and door gaps in
the pale colour with a dark outline. Added slabs and rooms SHALL be outlined in dark green and
changed ones in bright yellow (`#ffd33d`), and their floor tinted only as _Floor change in the plan
drawing_ says.

#### Scenario: Top view of an extension

- **WHEN** Diff mode is on in the top view of a revision that adds a lean-to and widens a window
- **THEN** the lean-to's walls are dark green and its floor pale green, and the window symbol is pale yellow with a dark amber outline

#### Scenario: Plan without Diff

- **WHEN** Diff mode is off
- **THEN** the plan drawing is exactly the normal plan

### Requirement: Floor change in the plan drawing

In Diff mode each storey's floor, the union of its slab and room outlines, SHALL be compared with
the base storey's. Floor only in the revision SHALL be tinted `#e6ffec` and floor only in the base
`#ffebe9`, with the door swings drawn over the tints. Floor that only changes room SHALL NOT be
tinted.

#### Scenario: Floor that only changes room

- **WHEN** Diff mode is on and the revision knocks the kitchen into `room-living`, or moves the wall between the bedroom and bathroom
- **THEN** those rooms' floors have no tint, and each reshaped room is outlined in bright yellow

#### Scenario: Room extended outwards

- **WHEN** Diff mode is on and the revision extends a room past the base's floor
- **THEN** only the new floor is tinted pale green, and floor the revision takes away is tinted pale red

### Requirement: Removed elements in the plan drawing

In Diff mode the plan-style drawing SHALL show what the revision removed, drawn from the base model
where it stood: walls, window symbols and door gaps in pale red (`#ffcecb`) with a dashed red
(`#cf222e`) outline, above the revision's own wall tops, so a bricked-up window shows over the wall
that now runs through it.

#### Scenario: Demolished wall from above

- **WHEN** Diff mode is on in the top view and the revision removes `wall-rear-kitchen`
- **THEN** that wall's outline is drawn pale red, dashed in red, where it stood

#### Scenario: Bricked-up window

- **WHEN** the revision removes a window from a wall it keeps
- **THEN** the window symbol is drawn in red over the wall

### Requirement: Removed elements as ghosts

In Diff mode the viewer SHALL load the base model's IFC alongside the revision. It SHALL draw only
the removed elements from it, in pale red (`#ffcecb`) and see-through, outlined in red (`#cf222e`).
If the base IFC is not in `out/`, Diff mode SHALL still colour added and changed elements, and the
status line SHALL say that removed elements need the base built.

#### Scenario: Demolished wall

- **WHEN** Diff mode is on and the revision removes `wall-rear-kitchen`
- **THEN** that wall is drawn pale red, see-through and outlined in red where it stood in the base model

#### Scenario: Only removed elements

- **WHEN** Diff mode is on
- **THEN** no element of the base model is drawn except the removed ones

#### Scenario: Base not built

- **WHEN** Diff mode is turned on and the base model's IFC is not in `out/`
- **THEN** added and changed elements are coloured, no ghosts are drawn, and the status line says to build the base model

#### Scenario: Existing after a Diff session

- **WHEN** the user turns Diff mode on for a revision, then switches to "Existing"
- **THEN** the existing building is drawn exactly as it was before Diff mode was used, with no ghost colours and no elements hidden

#### Scenario: Base loaded once

- **WHEN** "Existing" has already been shown, the base has not been rebuilt since, and the user then turns Diff mode on for a revision
- **THEN** the base model's IFC is not fetched again

#### Scenario: Rebuilt base

- **WHEN** the base model's IFC is rebuilt after "Existing" was shown
- **THEN** turning Diff mode on for a revision fetches the rebuilt base IFC, and the ghosts follow it

### Requirement: Hidden furniture in Diff

While furniture is hidden, a revision's Diff SHALL NOT draw an outline or ghost for a furnishing,
and SHALL still draw the Diff for every other element. Showing furniture SHALL restore the
furnishing outlines and ghosts.

#### Scenario: Diff with furniture hidden

- **WHEN** a revision is shown with Diff on, furniture hidden and a furnishing added or changed
- **THEN** the furnishing has no diff outline, while the revision's other changes still show theirs

#### Scenario: Removed furnishing

- **WHEN** a revision removes a furnishing and furniture is hidden
- **THEN** the removed furnishing's ghost is hidden too

### Requirement: Transparency

The viewer SHALL offer a **Transparency** switch, for any model, that draws elements see-through.
In Diff mode it SHALL fade only the unchanged elements, so the changes stay solid. In plan style it
SHALL fade the plan drawing too, so it shows in the top view. `?xray=1` SHALL turn it on at load.

#### Scenario: Existing building

- **WHEN** the viewer shows a base model and the user turns **Transparency** on
- **THEN** every element is drawn see-through, and the URL has `xray=1`

#### Scenario: With Diff

- **WHEN** Diff mode and Transparency are both on
- **THEN** added and changed elements are drawn solid in their diff colours, and every other element is see-through

#### Scenario: Top view

- **WHEN** Transparency is turned on in the top view in plan style
- **THEN** the plan drawing is drawn faded, and the picture changes

#### Scenario: Kept across switches

- **WHEN** Transparency is on and the user switches revision or chooses Existing
- **THEN** the newly shown model is drawn see-through too

### Requirement: Shown models start clean

A model the viewer shows SHALL be drawn exactly as its current Diff and Transparency settings
require, whatever it showed before. A revision kept loaded from an earlier Diff or Transparency
session SHALL NOT keep that session's colours, fading or outlines once they are turned off.

#### Scenario: Diff turned off, then back to a revision

- **WHEN** the user views a revision in Diff mode, turns Diff off, switches to another revision and back
- **THEN** the first revision is drawn in its normal colours, with no outlines

### Requirement: View changes land complete

Turning Diff mode or Transparency on or off SHALL crossfade from the previous finished picture to the
finished new one over about 60 ms, or replace it in one frame when the user prefers reduced motion.
Switching revision with either on SHALL keep the previous picture drawn until the new one is
complete. No frame SHALL show a half-applied picture.

#### Scenario: Toggling Diff

- **WHEN** the user turns Diff mode on
- **THEN** the picture changes from the previous finished picture to the finished Diff picture, through a crossfade of those two pictures

#### Scenario: Toggling Transparency

- **WHEN** the user turns Transparency on
- **THEN** the picture changes from the previous finished picture to the finished see-through picture, through a crossfade of those two pictures

#### Scenario: Reduced motion

- **WHEN** the user prefers reduced motion and turns Diff mode or Transparency on or off
- **THEN** the new picture replaces the old in one frame, with no crossfade

#### Scenario: Switching with Diff on

- **WHEN** Diff mode is on and the user switches to another revision
- **THEN** every frame drawn shows either the previous revision's Diff picture or the finished new one

### Requirement: Changes panel

In Diff mode the viewer SHALL show a panel with the count of added, changed and removed elements.
Each category SHALL have a checkbox; unchecking it SHALL draw that category as unchanged, or hide
the ghosts and plan outlines for removed. Below, the panel SHALL list every change by storey, with
its status and id. Clicking one SHALL frame the camera on that element.

#### Scenario: Counts

- **WHEN** Diff mode is on for a revision that adds 7 elements, changes 3 and removes 2
- **THEN** the panel shows 7 added, 3 changed and 2 removed

#### Scenario: Hide a category

- **WHEN** the user unchecks "removed"
- **THEN** the red ghosts and red plan outlines are hidden, and added and changed elements keep their colours

#### Scenario: Fly to a change

- **WHEN** the user clicks `wall-ext-north` in the list
- **THEN** the camera frames that wall, looking in the direction it was

#### Scenario: Panel hidden

- **WHEN** Diff mode is off
- **THEN** the panel is not shown

### Requirement: Diff follows the view

Diff colours, ghosts, the plan drawing and the panel's list SHALL follow storey visibility. Diff
mode SHALL stay on when switching between revisions of the same model, and SHALL be inactive while
"Existing" is shown, returning when a revision is chosen again. The comparison SHALL use the base
model's current building JSON, so a rebuilt base changes the diff.

#### Scenario: One storey shown

- **WHEN** Diff mode is on and only the ground storey is shown
- **THEN** only the ground storey's elements, ghosts and plan changes are drawn, and the list shows only ground-storey changes

#### Scenario: Switching revision

- **WHEN** Diff mode is on and the user switches to another revision
- **THEN** that revision is drawn in Diff mode against the base, and the camera has not moved

#### Scenario: Flicking to Existing

- **WHEN** Diff mode is on and the user switches to "Existing" and back
- **THEN** the base is drawn in normal colours, and the revision is drawn in Diff mode again

#### Scenario: Rebuilt base after Diff was off

- **WHEN** the base model is rebuilt while Diff is off and the user then turns Diff on
- **THEN** the revision is diffed against the rebuilt base, and the ghosts follow its rebuilt IFC

### Requirement: Hover shows diff status

In Diff mode, the hover label SHALL add the element's status to its id when the element is added,
changed or removed, for example `wall-ext-north · added`. A ghost SHALL be identified as its
removed base element.

#### Scenario: Hover an added wall

- **WHEN** hover identification and Diff mode are on and the pointer rests over an added wall
- **THEN** the label reads the wall's id followed by `· added`

#### Scenario: Hover a ghost

- **WHEN** the pointer rests over a removed wall's ghost
- **THEN** the label reads that wall's id followed by `· removed`

### Requirement: Diff snapshots

`render` on a revision SHALL also save a Diff-mode snapshot for each snapshot camera, to
`out/<name>.3d-diff-<view>.png`, with no changes panel. Snapshots of a base model SHALL be unchanged.
If the base IFC is missing, `render` SHALL write the Diff snapshots without ghosts and report a
WARNING.

#### Scenario: Revision render

- **WHEN** `render` runs on a built revision whose base is built
- **THEN** it writes the five normal snapshots and five `<name>.3d-diff-<view>.png` snapshots with ghosts

#### Scenario: Base render

- **WHEN** `render` runs on a base model
- **THEN** no Diff snapshots are written

#### Scenario: Base missing

- **WHEN** `render` runs on a revision whose base IFC is not in `out/`
- **THEN** the Diff snapshots are written without ghosts and a WARNING says to build the base model

### Requirement: Top view is true north up

The Top view SHALL turn its camera so true north, from the model's `northAngle`, points up the
screen, matching the plan sheet. Only the camera SHALL turn: the model, its plan overlays and its
measurements keep their plan coordinates. Flat labels SHALL still read left to right, and the
compass SHALL point straight up. A model with no `northAngle` SHALL look as before.

#### Scenario: Top view of a turned model

- **WHEN** the viewer shows the Top view of a model whose `northAngle` is 135°
- **THEN** plan +y points down and to the right on screen, room labels read left to right, and the compass points straight up

#### Scenario: Top view without a north angle

- **WHEN** the viewer shows the Top view of a model with no `northAngle`
- **THEN** plan +y points up the screen, as before

### Requirement: Project orientation override

`?orient=project` SHALL make the viewer ignore `northAngle` when it orients its views. The Top view
SHALL keep plan +y up, and the N, W, E and S snaps SHALL align with the plan axes while keeping
their labels. The compass SHALL still point to true north. Any other value, or none, SHALL mean true
north orientation.

#### Scenario: Project-oriented Top view

- **WHEN** the viewer is opened with `?view=top&orient=project` on a model whose `northAngle` is 135°
- **THEN** plan +y points up the screen and the compass points 135° counter-clockwise from up

#### Scenario: Project-oriented camera snaps

- **WHEN** the viewer is opened with `?orient=project` on a model whose `northAngle` is 135°
- **THEN** the N snap stands on plan +y and the W snap on plan −x, and their labels stay N and W

#### Scenario: Unknown orientation

- **WHEN** the viewer is opened with `?orient=sideways`
- **THEN** it orients its views to true north

### Requirement: Comparison in project orientation

The plan-versus-3D comparison SHALL draw both the plan and the viewer's top view in project
orientation, plan +y up, so walls align with pixel rows and columns whatever the model's
`northAngle`.

#### Scenario: Model with a north angle

- **WHEN** a model's `northAngle` is 135°
- **THEN** the comparison draws the plan and the top view in project orientation, and passes on the same storeys as it would with no north angle

### Requirement: Unshown rebuilds refresh the pickers

The viewer SHALL leave the scene alone and refresh the model picker and revision tree by re-reading
`/models.json`, keeping the current selection, when a model is rebuilt that is neither on screen nor
the base of a revision shown in Diff mode. A rebuilt base of a shown Diff revision SHALL instead
redraw the diff and ghosts from the rebuilt IFC.

#### Scenario: Another model rebuilt

- **WHEN** an IFC that is neither on screen nor the shown revision's Diff base is rebuilt
- **THEN** the scene does not change

#### Scenario: New revision appears

- **WHEN** a build writes an IFC for a revision that did not exist when the viewer opened
- **THEN** the revision tree lists it without a page navigation, and the current selection stays

#### Scenario: Rebuilt Diff base

- **WHEN** the shown revision's base is rebuilt while Diff mode is on
- **THEN** the diff and the removed elements' ghosts are redrawn from the new base

### Requirement: Failed reload

A reload that fails SHALL report the error in the status line, keep the viewer running and draw no model until a later load succeeds. It SHALL NOT navigate or move the camera.

#### Scenario: Unreadable rebuilt IFC

- **WHEN** the rebuilt IFC cannot be fetched or converted
- **THEN** the error is reported in the status, no model is drawn, and a later successful rebuild shows a model

### Requirement: Viewer navigation

The viewer SHALL group its controls into Model, Camera and Tools sections in a left-hand navigation
rail. Each row SHALL keep its label on the left and its control on the right. Persistent settings
SHALL use switches labelled with the setting they change, and each switch's track SHALL read the
current state, Off or On. Unavailable controls SHALL stay visible and disabled, and enabled controls
SHALL have a visible affordance. While first-person mode is on, the camera snaps SHALL be disabled.

#### Scenario: Grouped controls

- **WHEN** the viewer opens
- **THEN** the model picker sits above the Model section, which holds the revision tree and Levels, the camera snaps, the Orthographic switch and the First Person switch under Camera, and the constraints, ids, Measure and Clear controls under Tools

#### Scenario: Unavailable controls stay visible

- **WHEN** the shown model has no revisions
- **THEN** its Existing row has no revision children, and the Revision Diff switch is visible and disabled

#### Scenario: First-person mode

- **WHEN** the First Person switch is on
- **THEN** the camera snaps stay visible and disabled

#### Scenario: Switch state

- **WHEN** a persistent setting is off, then turned on
- **THEN** its switch track reads Off, then On

### Requirement: Camera snaps follow true north

The viewer SHALL offer isometric camera snaps for true north, west, east and south, plus Top. Each
snap SHALL look from its named true direction, using the model's `northAngle`, at the same isometric
elevation as the plan-corner views. Its label SHALL be N, W, E or S and SHALL NOT turn with the
model. The `?view=` values `n`, `e`, `s` and `w` SHALL select these snaps; `sw`, `se`, `ne` and `nw`
SHALL keep their plan-corner views and snapshot names as before.

#### Scenario: Turned model

- **WHEN** the viewer loads a model whose `northAngle` is 153°
- **THEN** the N, W, E and S snaps look from true north, west, east and south, and their labels stay N, W, E and S

#### Scenario: No north angle

- **WHEN** the viewer loads a model with no `northAngle`
- **THEN** the cardinal snaps look from plan north, west, east and south

#### Scenario: Plan-corner links

- **WHEN** the viewer is opened with `?view=ne` on a turned model
- **THEN** it still shows the plan's north-east corner view

### Requirement: Flat elevations

The viewer SHALL offer flat orthographic elevations Front, Back, Left and Right around the model's
front. Front SHALL look from `site.frontAngle`, the front's outward direction counter-clockwise
from plan +y and defaulting to 180 (plan south). Back SHALL be opposite; Left and Right SHALL be the
sides seen when facing the front. The elevations SHALL NOT turn with `northAngle`, and
`?view=front|back|left|right` SHALL select them.

#### Scenario: A set front angle

- **WHEN** the model's `frontAngle` is 90, so the front faces plan west
- **THEN** Front looks from plan west, Back from plan east, Left from plan north and Right from plan south

#### Scenario: Front angle omitted

- **WHEN** the model has no `frontAngle`
- **THEN** Front looks from plan south

### Requirement: Snapshot view switching

For each camera after the first, `render` SHALL switch the view in the loaded page and wait for
`window.__elmsteadViews` to count the settled choice before saving its PNG. The viewer SHALL
increment `window.__elmsteadViews` after a view choice has been applied and drawn, and SHALL expose
the view choice to the snapshot driver as `window.__elmsteadChooseView`.

#### Scenario: View settled before capture

- **WHEN** a snapshot camera is switched in the loaded page
- **THEN** the PNG is saved only after `window.__elmsteadViews` counts that choice, so the picture is the finished view

#### Scenario: Interactive view choice

- **WHEN** the user chooses a corner or Top view interactively
- **THEN** the viewer applies it and counts it in `window.__elmsteadViews` once it has drawn

### Requirement: Viewer production build

`npm run viewer:build` SHALL write a static viewer bundle to the git-ignored `dist/` directory,
including the application code, its web worker and its styles. The bundle SHALL load no code,
style, font or model from a CDN.

#### Scenario: Building the viewer

- **WHEN** `npm run viewer:build` runs on a clean checkout
- **THEN** it exits 0 and writes the app, its worker and its styles under `dist/`

#### Scenario: No CDN

- **WHEN** the built bundle is opened
- **THEN** it requests no script, style, font or model from a remote origin

### Requirement: Preview serving

`npm run viewer:preview` SHALL serve the built bundle with `/models.json`, the IFCs in the output
directory and the web-ifc WASM from `node_modules`, honouring `ELMSTEAD_OUT_DIR` as the dev server
does. Requests SHALL be confined to those directories, and for the same URL the built viewer SHALL
show the same UI and 3D result as the dev server.

#### Scenario: Preview a model

- **WHEN** `npm run viewer:preview` is opened with `?model=` naming a built IFC
- **THEN** the built viewer loads that model and its controls behave as in `npm run view`

#### Scenario: Preview honours the output directory

- **WHEN** `ELMSTEAD_OUT_DIR` names another folder and `npm run viewer:preview` starts
- **THEN** `/models.json` and `/out/*` serve that folder

#### Scenario: Preview confinement

- **WHEN** a preview request path encodes `..` and resolves into a sibling directory
- **THEN** the preview server returns 404 instead of the file

### Requirement: Winder treads band with the stair

The viewer's stair riser height SHALL count a winder's risers with the flights', so a winder's treads
band on the same height as the flights that follow it.

#### Scenario: Stair with a winder

- **WHEN** a stair rises 2200 mm over a winder of 3 risers and a flight of 8 risers
- **THEN** the viewer bands that stair on 200 mm, not on 275 mm from counting the flight's risers alone

### Requirement: Roof presentation

The viewer SHALL recognise roof planes through `STYLES.roof` and present them in their IFC colour in
every style. The plan style SHALL NOT patch their tops. Roof planes SHALL belong to their roof's
storey. A drawn roof's outline points SHALL count towards the shown bounds, and a hidden roof's SHALL
NOT, so a hidden roof's overhang never widens the frame. Choosing a notch SHALL NOT re-frame the
camera.

#### Scenario: Roof in 3D

- **WHEN** the viewer shows a roofed model on the Roof notch, in `?style=ifc`
- **THEN** the roof planes appear in the roof colour

#### Scenario: Roof in plan style

- **WHEN** the plan style shows a roofed model on the Roof notch
- **THEN** the roof keeps its colour, and its upward faces are neither painted charcoal nor discarded

#### Scenario: Overhang framed

- **WHEN** a drawn roof overhangs every wall of the shown storeys
- **THEN** the shown bounds include the overhang

#### Scenario: Front view on the Roof notch

- **WHEN** the interactive viewer shows the front view on the Roof notch
- **THEN** the framed height reaches the roof's top, so its ridge is not cut off

#### Scenario: Hidden overhang

- **WHEN** a roof that overhangs its walls is not drawn, because the selection is on its storey's
  notch
- **THEN** the shown bounds, and so the top view's framing, are as if the roof were not there

### Requirement: Roof notch

A model with a roof SHALL have a **Roof** notch above its topmost storey in the storey selector.
Choosing it SHALL show every storey and every roof, with the section sweep and without moving the
camera, and SHALL be written to the URL as `?roof=1` with no `storeys` parameter. Choosing any storey
SHALL clear `roof`. A single storey with a roof SHALL therefore have an enabled selector of two
notches.

#### Scenario: Choosing the roof

- **WHEN** a roofed model shows its topmost storey and the user chooses the Roof notch
- **THEN** every storey and the roof are drawn, the URL has `roof=1` and no `storeys`, and the
  camera has not moved

#### Scenario: Back to the top floor

- **WHEN** the Roof notch is chosen and the user chooses the topmost storey
- **THEN** the roof is hidden, the URL has neither `roof` nor `storeys`, and the picture is exactly
  as before the roof was chosen

#### Scenario: Model without roofs

- **WHEN** the shown model has no roofs
- **THEN** the selector has no Roof notch and the viewer's output is unchanged

#### Scenario: Storeys with the Roof notch's roofs

- **WHEN** the viewer is opened with `?roof=1` and a `?storeys=` list
- **THEN** the selector shows a custom value, and Arrow Up from it chooses the Roof notch

#### Scenario: Single storey with a roof

- **WHEN** the shown model has a single storey with a roof
- **THEN** the selector has two notches, the storey and Roof, and is enabled

### Requirement: Which roofs are drawn

A roof SHALL be drawn when its storey is shown and either the Roof notch is chosen or a storey above
its storey is shown. A roof over the topmost storey is therefore drawn only on the Roof notch, and a
roof over a lower storey, such as a single-storey outrigger, appears once the selection reaches the
storey above it.

#### Scenario: Outrigger roof below the top floor

- **WHEN** a model has a roof on its ground storey and the user chooses the first floor
- **THEN** the ground storey's roof is drawn beside the first floor, and the main roof is not

#### Scenario: Roof hides with its storey

- **WHEN** `?storeys=` shows only storeys below a roof's storey, with `roof=1`
- **THEN** the roof is not drawn

### Requirement: Default roof selection

Interactively, with no `roof` or `storeys` parameter, the viewer SHALL open on the topmost storey, so
the top view reads as that storey's plan. In snapshots with no `storeys` parameter it SHALL open on
the Roof notch, so `render`'s snapshots show the building with its roof. `?roof=0|1` SHALL override
either default, and a `?storeys=` selection SHALL open on that selection, with the roof notch only
when `roof=1` is also given.

#### Scenario: Interactive default

- **WHEN** the interactive viewer opens a roofed model with no `roof` or `storeys` parameter
- **THEN** the topmost storey is chosen, no roof over it is drawn, and the top view reads like that
  storey's plan

#### Scenario: Snapshots show the roof

- **WHEN** `render` writes a roofed model's snapshots
- **THEN** the corner and top snapshots show the roof in its colour

#### Scenario: Snapshot override

- **WHEN** the viewer is opened with `?snapshot=1&roof=0`
- **THEN** the roof over the topmost storey is not drawn

#### Scenario: Plan and 3D comparison

- **WHEN** the plan-versus-3D test renders the top view of a roofed storey with flat walls, as a
  snapshot with `?storeys=` naming that storey alone
- **THEN** its roof is not drawn, and the comparison is the same as without the roof

### Requirement: Roof diff status reaches its planes

In Diff mode, a roof's added or removed status SHALL colour each of its planes, and its changed
status SHALL colour only the planes it added or changed, because the
`IfcRoof` that carries the roof's id has no geometry. A plane of a changed roof that is identical in
both models SHALL be drawn as unchanged. A removed roof's planes, and a plane a changed
roof lost, SHALL be drawn as ghosts. A roof's outlines and ghosts SHALL be drawn only when its roof
would be (see _Which roofs are drawn_), and flying to a roof SHALL frame its planes, choosing the
Roof notch first when the selection does not draw it.

#### Scenario: Changed pitch

- **WHEN** a revision changes one plane's pitch and Diff mode is on
- **THEN** the changes panel lists the roof as changed, and that plane is drawn in the changed
  colour

#### Scenario: Unchanged plane of a changed roof

- **WHEN** a revision changes the rear plane of a two-plane roof and leaves its front plane alone
- **THEN** the rear plane is drawn in the changed colour and the front plane as unchanged

#### Scenario: Removed roof

- **WHEN** a revision removes a roof and Diff mode is on
- **THEN** the roof's planes are drawn as removed ghosts from the base model

#### Scenario: A lost plane

- **WHEN** a revision keeps a gable's rear plane and drops its front one
- **THEN** the roof is listed as changed and the dropped plane is drawn as a ghost

#### Scenario: Hidden roof in Diff

- **WHEN** a revision changes or removes the main roof and the selection is on the attic's notch
- **THEN** no outline or ghost of that roof is drawn, so the picture matches an unchanged revision

#### Scenario: Flying to a roof

- **WHEN** the selection is on the attic's notch and the user clicks the changed roof in the changes
  panel
- **THEN** the Roof notch is chosen and the camera frames the roof's planes

### Requirement: Furnishing presentation

The viewer SHALL recognise the IFC colours of furniture and of sanitary fittings as such and show
each in its own colour in 3D and in plan style, as it shows other IFC geometry. The plan overlay
SHALL NOT draw furnishings and SHALL NOT change because of them. Furnishing pixels SHALL classify as
neither wall, room nor paper in the plan-versus-3D comparison, so the comparison skips them.

#### Scenario: Furnishings in 3D

- **WHEN** the viewer shows a model with a sofa and a bath in 3D or `?style=ifc`
- **THEN** the sofa appears in the furniture colour and the bath in the sanitary colour

#### Scenario: Furnishings in plan style

- **WHEN** the viewer shows a furnished storey in plan style
- **THEN** the furnishings appear as IFC geometry in their colours and the plan overlay is unchanged

#### Scenario: Furnishing pixels are not compared

- **WHEN** the plan-versus-3D comparison sees a furnishing colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

### Requirement: Furnishing storey visibility

A furnishing SHALL be hidden when its storey is hidden, like the storey's other geometry.

#### Scenario: Hiding the furnishing's storey

- **WHEN** a furnished storey is hidden with `?storeys=` or the selector
- **THEN** its furnishings are hidden with it

#### Scenario: Showing the furnishing's storey

- **WHEN** the storey is shown again
- **THEN** its furnishings are shown

### Requirement: Outlying furnishing framing

A furnishing outside the walls, slabs and rooms SHALL be included in the viewer's shown bounds for
3D views and walk entry, so it is not cropped, and its top SHALL count towards its storey's height.

#### Scenario: Outlying furnishing in the view

- **WHEN** a model has a furnishing outside its walls, slabs and rooms
- **THEN** the 3D views and walk entry include the furnishing in the framed bounds

#### Scenario: Furnishing on a storey with no walls

- **WHEN** a storey has furnishings and no walls, and its furnishings reach higher than its slabs
- **THEN** the storey's height in the viewer reaches the top of its tallest furnishing

### Requirement: Furnishing identity

Hovering or picking a furnishing SHALL show its id, like any other element.

#### Scenario: Hover a chair

- **WHEN** the pointer is over one part of a chair
- **THEN** the label shows the chair's id, not a part name

### Requirement: Furniture visibility switch

The viewer SHALL provide a **Furniture** switch and `?furnishings=0|1` that hide or show every
furnishing — furniture and sanitary fittings alike — on every shown storey. The switch SHALL be on
by default, including in snapshots, and `?furnishings=0` SHALL start it off. The existing
`?furniture=0|1` parameter SHALL continue to control furnishing labels only.

#### Scenario: Default

- **WHEN** the viewer is opened with no `furnishings` override
- **THEN** every furnishing is drawn and the **Furniture** switch is on

#### Scenario: Furniture off

- **WHEN** the viewer is opened with `?furnishings=0`
- **THEN** no furnishing geometry is drawn on any shown storey, while walls, floors, railings and
  stairs are drawn as before

#### Scenario: Switched off in the viewer

- **WHEN** the user turns **Furniture** off and then on
- **THEN** every furnishing on the shown storeys disappears and comes back, and no other element
  changes

#### Scenario: A storey change keeps furniture hidden

- **WHEN** furniture is hidden and the user shows another storey
- **THEN** that storey's furnishings are hidden too, and the storey's other elements follow the
  storey selection as they normally do

#### Scenario: Snapshot that asks for an unfurnished room

- **WHEN** the viewer is opened with `?snapshot=1&furnishings=0`
- **THEN** the snapshot has no furnishing geometry

### Requirement: Roof windows go with their roof

A roof window SHALL belong to its roof's `roof:<storey>` unit, so it is drawn exactly when its roof
is (see _Which roofs are drawn_). It SHALL keep the window glazing and frame colours in every style,
as a wall window does.

#### Scenario: Hidden with the roof

- **WHEN** a roofed model with a roof window over its topmost storey is shown on that storey's notch
- **THEN** neither the roof nor the roof window is drawn

#### Scenario: Shown on the Roof notch

- **WHEN** the Roof notch is chosen
- **THEN** the roof window is drawn in the slope with its glass and frame colours

### Requirement: Roof window diff status

In Diff mode a roof window SHALL carry its own added, changed or removed status. Its outline and
ghost SHALL be drawn only when its roof would be, and flying to it SHALL choose the Roof notch first
when the selection does not draw its roof.

#### Scenario: Added roof window in Diff

- **WHEN** a revision adds a roof window and Diff mode is on, on the Roof notch
- **THEN** the changes panel lists the roof window as added, and it is drawn in the added colour

#### Scenario: Flying to a roof window

- **WHEN** the selection is on the topmost storey's notch and the user clicks a changed roof window
  in the changes panel
- **THEN** the Roof notch is chosen and the camera frames the roof window

### Requirement: Nested revisions in the revision tree

Each revision row SHALL have that revision's built nested revisions as its child rows, at any
depth, in name order, each showing only its own revision name. A revision that is not built but has
a built nested revision SHALL have a disabled row, so its nested revisions keep their place.

#### Scenario: Nested revision

- **WHEN** `out/` holds `elmstead.ifc`, `elmstead@rear-extension.ifc` and `elmstead@rear-extension@roof-terrace.ifc`
- **THEN** the tree shows `Existing`, with `rear-extension` beneath it and `roof-terrace` beneath `rear-extension`

#### Scenario: Parent not built

- **WHEN** `out/` holds `elmstead.ifc` and `elmstead@rear-extension@roof-terrace.ifc` but no `elmstead@rear-extension.ifc`
- **THEN** the tree shows `rear-extension` disabled beneath `Existing`, with `roof-terrace` beneath it

#### Scenario: One model in the picker

- **WHEN** `out/` holds `elmstead@rear-extension@roof-terrace.ifc`
- **THEN** the model picker lists `elmstead` once and lists no name containing `@`

### Requirement: Diff compares a nested revision with its parent

For a nested revision, Diff mode, its changes panel, its ghosts and its Diff snapshots SHALL compare
it with its parent revision, using the parent's building JSON and IFC in place of the base model's.
When the parent's IFC is not in `out/`, the status line and the `render` WARNING SHALL name the
parent revision to build. A rebuilt parent SHALL refresh the diff as a rebuilt base does. The
**Revision Diff** tooltip SHALL name what the shown revision is compared with.

#### Scenario: Only this step's changes

- **WHEN** Diff mode is on and the viewer shows `elmstead@rear-extension@roof-terrace`, which adds one railing to `rear-extension`
- **THEN** only the railing is coloured as added, and nothing `rear-extension` changed from Existing is coloured

#### Scenario: Ghosts from the parent

- **WHEN** Diff mode is on for a nested revision that removes a wall its parent added
- **THEN** that wall is drawn as a ghost where it stood in the parent revision

#### Scenario: Parent not built

- **WHEN** Diff mode is turned on for a nested revision whose parent's IFC is not in `out/`
- **THEN** added and changed elements are coloured, no ghosts are drawn, and the status line says to build the parent revision

#### Scenario: Nested Diff snapshots

- **WHEN** `render` runs on a built nested revision whose parent is built
- **THEN** it writes five `<name>.3d-diff-<view>.png` snapshots, with ghosts drawn from the parent's IFC

#### Scenario: Rebuilt parent

- **WHEN** Diff mode is on for `elmstead@rear-extension@roof-terrace` and `elmstead@rear-extension` is rebuilt
- **THEN** the diff, colours and ghosts follow the rebuilt parent without the user choosing the revision again

#### Scenario: Tooltip names the parent

- **WHEN** the viewer shows `elmstead@rear-extension@roof-terrace`
- **THEN** the **Revision Diff** tooltip says it compares with `rear-extension`, and for `elmstead@rear-extension` it says Existing

### Requirement: Furnishing labels in 3D

When furnishing labels are on, the viewer SHALL draw each furnishing's label (see the furnishings
spec) as a camera-facing billboard centred over the furnishing and just above its top, which is its
storey's elevation plus its `elevationOffset` plus its height. It SHALL turn to face the camera
directly in every view and be drawn in front of walls and furniture instead of being hidden by them.

#### Scenario: Labels on

- **WHEN** the viewer shows a model with a sofa on its only storey, with furnishing labels on
- **THEN** a label reading `Sofa` and `2000 × 900 × 850` is drawn above the sofa

#### Scenario: Raised furnishing

- **WHEN** a shelf has `elevationOffset: 900`
- **THEN** its label sits above the shelf's raised top, not above its base

#### Scenario: Same text as the plan

- **WHEN** the viewer and the plan both show a furnishing
- **THEN** their label text is identical

#### Scenario: Facing the camera

- **WHEN** the camera looks at a furnishing from a low oblique angle
- **THEN** its label is a billboard facing the camera

#### Scenario: Label behind a wall

- **WHEN** a wall lies between the camera and a furnishing's label
- **THEN** the label is still drawn in front of the wall

### Requirement: Furnishing labels have their own switch

Furnishing labels SHALL be on and off with the **Furniture Labels** switch and
`?furniture=0|1`, independently of the **Room Labels** switch and `?labels=0|1`, which control room
labels, dimensions and the compass and SHALL NOT change furnishing labels. Furnishing labels SHALL be
on by default, and off in snapshots unless `?furniture=1` asks for them. They SHALL follow the room
labels' storey rule: only the topmost shown storey's furnishing labels are drawn.

#### Scenario: Default

- **WHEN** the viewer is opened with no `furniture` or `labels` override
- **THEN** furnishing labels are drawn and the **Furniture Labels** switch is on

#### Scenario: Furniture labels off

- **WHEN** the viewer is opened with `?furniture=0`
- **THEN** no furnishing label is drawn, the furnishing is still drawn, and room labels are unaffected

#### Scenario: Room labels off

- **WHEN** the viewer is opened with `?labels=0`
- **THEN** furnishing labels are still drawn

#### Scenario: The switches are independent

- **WHEN** the user turns **Furniture Labels** off, then back on, and turns **Room Labels** off
- **THEN** each switch changes only its own labels, and the other switch's state does not change

#### Scenario: Snapshot

- **WHEN** the viewer is opened with `?snapshot=1`
- **THEN** no furnishing labels are drawn

#### Scenario: Snapshot that asks

- **WHEN** the viewer is opened with `?snapshot=1&furniture=1`
- **THEN** furnishing labels are drawn

#### Scenario: Lower storey

- **WHEN** more than one storey is shown and a lower storey has a furnishing
- **THEN** that furnishing's label is not drawn

### Requirement: Furniture labels follow the furniture switch

When furniture is hidden, furnishing labels SHALL NOT be drawn, whatever the **Furniture Labels**
switch and `?furniture=` say. Hiding furniture SHALL NOT change the **Furniture Labels** switch's own
state, and showing furniture again SHALL restore the labels it asks for.

#### Scenario: Furniture off with labels on

- **WHEN** the viewer is opened with `?furnishings=0` and furnishing labels are on
- **THEN** no furnishing label is drawn and the **Furniture Labels** switch still reads on

#### Scenario: Furniture back on

- **WHEN** furniture is hidden with furnishing labels on, and the user turns **Furniture** back on
- **THEN** the furnishing labels are drawn again

#### Scenario: Labels off independently

- **WHEN** furniture is shown and the user turns **Furniture Labels** off
- **THEN** the furnishing geometry is still drawn, as it is today

### Requirement: Nested furniture-labels switch

The **Furniture Labels** switch SHALL be drawn as a child of **Furniture**, indented
beneath it, and SHALL be disabled while furniture is hidden. Its checked state SHALL be unchanged by
the parent, so it still shows the choice that takes effect when furniture returns.

#### Scenario: Child of the furniture switch

- **WHEN** the viewer shows its controls
- **THEN** **Furniture Labels** is drawn indented beneath **Furniture**

#### Scenario: Disabled while furniture is hidden

- **WHEN** the user turns **Furniture** off
- **THEN** **Furniture Labels** is disabled and greyed out, and its checked state is unchanged

#### Scenario: Enabled when furniture returns

- **WHEN** the user turns **Furniture** back on after hiding it
- **THEN** **Furniture Labels** is enabled again, showing the state it had before

### Requirement: Labels hide with their storey's roof

Room labels and furnishing labels SHALL NOT be drawn while a roof over their storey is drawn, which
is on the Roof notch for the topmost storey.

#### Scenario: Roof notch

- **WHEN** a roofed model is shown on the Roof notch with labels on
- **THEN** no room label and no furnishing label of the roofed storey is drawn

#### Scenario: Top floor of a roofed model

- **WHEN** the same model is shown on its top floor, with its roof not drawn
- **THEN** the room labels and furnishing labels are drawn

#### Scenario: Unroofed model

- **WHEN** a model with no roofs is shown
- **THEN** the Roof notch does not exist and its labels are unaffected

### Requirement: Labels hide in first-person mode

Room labels and furnishing labels SHALL NOT be drawn in first-person mode, and SHALL be drawn again
when the mode ends, as the hover label already does.

#### Scenario: Walking

- **WHEN** first-person mode is on
- **THEN** no room label and no furnishing label is drawn

#### Scenario: Leaving first-person mode

- **WHEN** first-person mode ends with labels on
- **THEN** the room labels and furnishing labels are drawn again

### Requirement: Ready waits for a startup reload

The viewer SHALL set `window.__elmsteadReady` only once the model it is showing is fully drawn.
When a rebuilt-IFC notice arrives before the first model has finished loading, the viewer SHALL
carry out that reload first and SHALL NOT set the flag until it is complete and its frames are
drawn. The startup modes `?walk=1` and `?measure=1` SHALL be applied after that reload, so a
rebuild announced during startup does not end a walk the URL asked for. A notice that arrives after
the flag is set SHALL be a live reload, as "Viewer reloads on
rebuild" describes, and SHALL NOT clear the flag.

#### Scenario: Rebuild announced while the first load is running

- **WHEN** the dev server announces the model's rebuilt IFC while the viewer is still loading it
- **THEN** `__elmsteadReady` is not set until the reload has finished, and when it is set the model's room labels are drawn and the status no longer says it is loading

#### Scenario: Walk mode requested while a rebuild is announced

- **WHEN** the viewer is opened with `?walk=1` and the dev server announces the model's rebuilt IFC while it is loading
- **THEN** the reload finishes first and walk mode is on when `__elmsteadReady` is set

#### Scenario: No rebuild during startup

- **WHEN** the viewer starts and no rebuild is announced
- **THEN** `__elmsteadReady` is set two frames after the model is drawn, as before

#### Scenario: Rebuild after ready

- **WHEN** the dev server announces a rebuilt IFC after `__elmsteadReady` is set
- **THEN** the flag stays set and the model is swapped in as "Viewer reloads on rebuild" describes

### Requirement: Dormer walls with the storey, dormer roof with the roof

A dormer's front wall, cheeks and window SHALL belong to its storey's unit, so they are
drawn exactly when the storey is shown. Its roof slab SHALL belong to its host roof's
`roof:<storey>` unit, so it is drawn exactly when its roof is. On the storey's own notch the walls
and window are drawn with the host roof and the dormer roof hidden; on the Roof notch all parts are
drawn. The parts SHALL keep the wall, roof, glazing and frame colours in every style, and plan style
SHALL give the walls and roof the treatment it gives other walls and roofs.
A drawn dormer's walls SHALL count towards the storey's framed height and its roof towards the roof's;
the plan bounds SHALL NOT change.

#### Scenario: Shown on the storey's notch

- **WHEN** a roofed model with a dormer over its topmost storey is shown on that storey's notch
- **THEN** the front wall from the floor, the cheeks and the window are drawn, and
  the dormer roof and the host roof are hidden

#### Scenario: Shown on the Roof notch

- **WHEN** the Roof notch is chosen
- **THEN** the dormer roof is drawn with the host roof, above the already drawn walls and window

#### Scenario: Taller than the storey

- **WHEN** a drawn dormer's walls rise above the storey's walls
- **THEN** the front view on that storey's notch includes them, and the dormer roof is not cut off
  on the Roof notch

#### Scenario: Plan style

- **WHEN** the plan style shows a dormered model
- **THEN** the dormer's walls and roof are treated as walls and roofs, with no new presentation

#### Scenario: Plan bounds unchanged

- **WHEN** a dormer is drawn with its storey
- **THEN** the viewer's plan bounds are the same as without it

### Requirement: Dormer diff status

In Diff mode a dormer SHALL carry its own added, changed or removed status on all its parts. Its
outline and ghost SHALL follow its roof, and flying to it SHALL choose the Roof notch first when the
selection does not draw its roof.

#### Scenario: Added dormer in Diff

- **WHEN** a revision adds a dormer and Diff mode is on, on the Roof notch
- **THEN** the changes panel lists the dormer as added, and its walls, roof and window are drawn in
  the added colour

#### Scenario: Removed dormer

- **WHEN** a revision removes a dormer and Diff mode is on
- **THEN** the dormer's parts are drawn as removed ghosts from the base model

#### Scenario: Hidden dormer in Diff

- **WHEN** a revision changes a dormer and its roof is hidden
- **THEN** no outline or ghost of the dormer is drawn, so the picture matches an unchanged revision

#### Scenario: Flying to a dormer

- **WHEN** the user clicks a changed dormer in the changes panel while its roof is hidden
- **THEN** the Roof notch is chosen and the camera frames the dormer's parts

### Requirement: Structural presentation

The viewer SHALL recognise a beam's and a truss's structure colour as structural and show it in that
colour in 3D and in plan style. The plan overlay SHALL NOT draw beams or trusses and SHALL NOT
change because of them. Structural pixels SHALL classify as neither wall, room nor paper in the
plan-versus-3D comparison, so the comparison skips them. Plan style SHALL give structural material
no special recolour.

#### Scenario: Beam in 3D

- **WHEN** the viewer shows a model with a beam in 3D or `?style=ifc`
- **THEN** the beam appears in the structure colour

#### Scenario: Truss in 3D

- **WHEN** the viewer shows a model with a truss in 3D or `?style=ifc`
- **THEN** its top chords and collar appear in the structure colour

#### Scenario: Structural in plan style

- **WHEN** the viewer shows a model with beams and trusses in plan style
- **THEN** they appear as IFC geometry in the structure colour, and the plan overlay is unchanged

#### Scenario: Structural pixels are not compared

- **WHEN** the plan-versus-3D comparison sees the structure colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

### Requirement: Structural storey visibility and framing

A beam's and a truss's parts SHALL be hidden and shown with their storey, like its other geometry.
A truss's assembly carries no body, and its members carry the truss's id. A drawn beam or truss
SHALL count towards the storey's framed height, and its lowest point towards the framed bottom. One
outside the walls, slabs and rooms SHALL widen the shown bounds for 3D views and walk entry. In Diff
mode each beam and truss SHALL carry its own added, changed or removed status on all its parts.

#### Scenario: Hiding the structural storey

- **WHEN** a storey with a beam and a truss is hidden with `?storeys=` or the selector
- **THEN** the beam and both truss members are hidden with it

#### Scenario: Showing the structural storey

- **WHEN** that storey is shown again
- **THEN** the beam and the truss appear again

#### Scenario: Taller than the storey's walls

- **WHEN** a truss's apex is above the storey's walls
- **THEN** the framed view of that storey includes the apex

#### Scenario: Lower than the storey floor

- **WHEN** a beam hangs below its storey floor
- **THEN** the framed view of that storey includes its underside

#### Scenario: Outlying beam

- **WHEN** a beam reaches beyond the walls, slabs and rooms
- **THEN** the 3D views and walk entry include it in the framed bounds

#### Scenario: Added truss in Diff

- **WHEN** a revision adds a truss and Diff mode is on
- **THEN** the changes panel lists the truss as added, and its two chords and collar are drawn in
  the added colour

#### Scenario: Removed beam in Diff

- **WHEN** a revision removes a beam and Diff mode is on
- **THEN** the beam is drawn as a removed ghost from the base model

### Requirement: External sill presentation

The viewer SHALL recognise a sill's IFC colour as a sill, which is white like the window frames. In
plan style it SHALL paint every face of a sill in the plan's charcoal, unlit, as a wall's tops are. The plan overlay SHALL NOT draw sills and SHALL NOT change
because of them. A sill SHALL be hidden with its window's storey, and in Diff mode it SHALL follow
its window's status.

#### Scenario: Sill in 3D

- **WHEN** the viewer shows a model with window sills in 3D or `?style=ifc`
- **THEN** each board appears in the sill colour, white like the window frames

#### Scenario: Sill in plan style

- **WHEN** the viewer shows a model with window sills in plan style
- **THEN** every face of the board is charcoal, so the board and the wall's own sill face read as one
  block with no white edge, and the plan overlay is unchanged

#### Scenario: Hiding the sill's storey

- **WHEN** a window's storey is hidden with `?storeys=` or the selector
- **THEN** its sill is hidden with it

#### Scenario: Changed window's sill

- **WHEN** Diff mode is on and a window with a sill is changed by the revision
- **THEN** the board is drawn with the window's pale colour and see-through, like its glazing

### Requirement: Ground in the viewer

In every viewer style except `blueprint` the viewer SHALL draw the IFC's ground element: a slab at
the building's ground level, wider than the building on every side by the IFC ground's derived
margin (at least 5 m, and enough to cover the building's longest shadow at the sun's lowest
elevation), with a hole wherever the ground surface is cut — where the building stands and over a
slab whose top is below the ground level — so a storey below the ground or a sunken area is not
covered. The level SHALL be the model's `groundLevel`, 0 when omitted. The ground SHALL be in its
own colour and very faintly transparent (10%), and its top face SHALL be drawn in plan style too,
where the tops of floor slabs are not.

#### Scenario: Building with a street level

- **WHEN** a model sets `groundLevel` to its street level and is shown
- **THEN** the ground is drawn at the street level and extends the IFC ground's derived margin
  beyond the building's plan extent on every side, which is at least 5 m

#### Scenario: A tall building's ground

- **WHEN** the building's tallest point stands 9 m above the ground level
- **THEN** the ground extends at least 25 m beyond the building's plan extent, so the sun's shadow
  at the ends of the arc lands on the ground

#### Scenario: A storey below the ground shows

- **WHEN** a model's basement lies below the ground level and is shown
- **THEN** the ground does not cover the basement's footprint, so its walls and rooms can be seen

#### Scenario: A sunken slab shows

- **WHEN** a model has a slab whose top is below the ground level and is shown
- **THEN** the ground does not cover that slab, so the sunken area can be seen

#### Scenario: Default ground level

- **WHEN** a model omits `groundLevel` and is shown
- **THEN** the ground is at 0 mm, the ground floor's level

#### Scenario: Default style

- **WHEN** the viewer is opened with no `style` parameter and not as a snapshot
- **THEN** the viewer is in plan style and the ground is drawn

#### Scenario: Ground in another style

- **WHEN** the viewer is opened with `?style=drawing-wash`
- **THEN** the ground is drawn, in that style's look

#### Scenario: Ground in blueprint

- **WHEN** the viewer is opened with `?style=blueprint`
- **THEN** the ground is not drawn, because the blueprint's drafting grid stands in for it, and the Ground switch is disabled and shown off, with a note that says so

### Requirement: Ground reaches the horizon

Beyond the IFC's ground element, in every style that draws the ground and when the model JSON
beside the IFC is present, the viewer SHALL draw a viewer-only horizon field: a flat area at the
same ground level, colour and transparency, joining the slab's outer edge with no seam and
surrounding the viewer. Its far edge SHALL lie at least 5 km past the building's plan extent and
past the camera in every direction, and SHALL grow with the camera's height, so the ground reaches
the horizon from any viewpoint — including towards and behind the camera — and no ground edge is
in view at any zoom, in either projection. It SHALL NOT be exported, part of the IFC, or part of
the sun's shadow receivers. It SHALL be drawn from below as well, as its underside, so the ground
plane is there from every angle.

#### Scenario: Ground to the horizon

- **WHEN** a model is shown in a style that draws the ground
- **THEN** the ground runs from the building to the horizon in every direction with no visible
  edge, in the same colour and at the same level as the IFC's slab

#### Scenario: A distant or high view

- **WHEN** the camera is kilometres from the building, or kilometres up
- **THEN** the ground still fills the view to the horizon, including under the camera, rather than
  ending as a finite patch around the building

#### Scenario: Seamless join

- **WHEN** the ground is shown from above or at a grazing angle
- **THEN** no line or gap shows where the horizon field meets the IFC's slab

#### Scenario: Street-level eye

- **WHEN** the eye is lowered to a fraction of a metre above the ground
- **THEN** the ground fills the foot of the picture, with no band of backdrop where the camera's
  near plane would have cut it

#### Scenario: Zoomed out

- **WHEN** an orthographic orbit view is zoomed out, so its frustum widens without the camera
  moving
- **THEN** the ground fills the foot of the picture too, including the part nearer than the
  camera's position, with no band of page

#### Scenario: Eye below the ground

- **WHEN** the eye is below the ground's level
- **THEN** the field is still drawn, as its underside, at the same level and with the same fade at
  its rim, so the ground plane is unbroken whether it is seen from above or from below

#### Scenario: Another viewer

- **WHEN** the IFC is opened in another viewer
- **THEN** its ground is the same finite slab, without the horizon field

#### Scenario: Horizon in blueprint

- **WHEN** the viewer is opened with `?style=blueprint`
- **THEN** no ground is drawn, and no horizon field either

#### Scenario: Horizon in a snapshot

- **WHEN** the viewer is opened with `?snapshot=1` and the ground on
- **THEN** the horizon field is drawn, like the ground

#### Scenario: Transparency

- **WHEN** Transparency is on
- **THEN** the slab and the horizon field are see-through by the same amount, with no visible join

#### Scenario: No model JSON

- **WHEN** the viewer shows an IFC with no building JSON beside it
- **THEN** it draws the IFC's slab alone, with no horizon field, as it already has no derived
  margin, sun decal or plan layers

### Requirement: Ground fades at its edge

The viewer SHALL fade the ground out only at the far rim of its horizon field, in every style that
draws the ground, so it has no hard border. The rim SHALL follow the camera: the field is solid
from the building to the camera and around both, and the fade lies at that far edge, which SHALL
stay beyond the visible horizon as the camera moves and rises. The fade SHALL be drawn by the
viewer only: the IFC's ground element is unchanged.

#### Scenario: Edge of the ground

- **WHEN** the ground is shown at any zoom, from any viewpoint
- **THEN** it is solid from the building to the horizon, with no hard edge in view

#### Scenario: Other viewers

- **WHEN** the IFC is opened in another viewer
- **THEN** the ground is the same very faintly transparent slab as before, with a hard edge

### Requirement: Ground switch

The viewer SHALL provide a **Ground** switch and `?ground=0|1` that hide or show the ground,
including its horizon field. The switch SHALL be on by default, including in snapshots, and
`?ground=0` SHALL start it off. In `blueprint` style, which draws no ground, the switch is disabled
and shown off (see _Ground switch with blueprint_). The tests that compare pictures SHALL open the
viewer with `?ground=0`.

#### Scenario: Default

- **WHEN** the viewer is opened with no `ground` override, in any style but `blueprint`
- **THEN** the ground is drawn and the **Ground** switch is on

#### Scenario: Ground off

- **WHEN** the viewer is opened with `?ground=0`
- **THEN** no ground is drawn and the **Ground** switch is off

#### Scenario: Switched in the viewer

- **WHEN** the user turns **Ground** off and then on
- **THEN** the ground disappears and comes back, and no other element changes, and the URL says `ground=0` while it is off

#### Scenario: Snapshot without the ground

- **WHEN** the viewer is opened with `?snapshot=1&ground=0`
- **THEN** the snapshot has no ground

#### Scenario: Plan-versus-3D comparison

- **WHEN** the plan-versus-3D comparison renders the viewer's top view
- **THEN** it does so with `?ground=0`, and the comparison is unchanged

### Requirement: Ground belongs to no storey

A storey choice SHALL NOT hide, move or change the ground or its horizon field, and neither SHALL
change how the view is framed. The storey section sweep MAY clip the ground and its horizon field
only where the ground level lies above the lowest shown storey's top. The ground MAY be picked and
measured to, as any element is; the horizon field is not an element and is not picked.

#### Scenario: Storey change

- **WHEN** the user shows a different storey
- **THEN** the ground stays where it is and is not hidden

#### Scenario: Framing

- **WHEN** a model is framed with the ground on and with it off
- **THEN** the framing is identical

#### Scenario: Hovering the ground

- **WHEN** Ids on hover is on and the pointer is over the ground
- **THEN** the hover names the ground, and over the middle of the house it names the floor, not the ground

#### Scenario: Sweeping the ground

- **WHEN** only a storey below the ground level is shown and the section sweep lies below the
  ground
- **THEN** the ground and its horizon field are cut away together, so the storey below is visible

### Requirement: Drainage presentation

The viewer SHALL recognise a gutter's and a downpipe's drainage colour as drainage and show it in
that colour in 3D and in plan style. The plan overlay SHALL NOT draw gutters or downpipes and SHALL
NOT change because of them. Drainage pixels SHALL classify as neither wall, room nor paper in the
plan-versus-3D comparison, so the comparison skips them. Plan style SHALL give drainage material no
special recolour.

#### Scenario: Gutter in 3D

- **WHEN** the viewer shows a model with a gutter in 3D or `?style=ifc`
- **THEN** the gutter appears in the drainage colour

#### Scenario: Downpipe in 3D

- **WHEN** the viewer shows a model with a downpipe in 3D or `?style=ifc`
- **THEN** the downpipe appears in the drainage colour

#### Scenario: Drainage in plan style

- **WHEN** the viewer shows a model with a gutter and a downpipe in plan style
- **THEN** they appear as IFC geometry in the drainage colour, and the plan overlay is unchanged

#### Scenario: Drainage pixels are not compared

- **WHEN** the plan-versus-3D comparison sees the drainage colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

### Requirement: Drainage storey visibility and framing

A gutter and a downpipe SHALL be hidden and shown with their storey, like its other geometry, even
when a downpipe reaches other storeys. A drawn gutter or downpipe SHALL count towards the storey's
framed height, and its lowest point towards the framed bottom. One outside the walls, slabs and
rooms SHALL widen the shown bounds for 3D views and walk entry. In Diff mode each gutter and
downpipe SHALL carry its own added, changed or removed status.

#### Scenario: Hiding the storey

- **WHEN** a storey with a gutter and a downpipe is hidden with `?storeys=` or the selector
- **THEN** the gutter and the downpipe are hidden with it

#### Scenario: Showing the storey

- **WHEN** that storey is shown again
- **THEN** the gutter and the downpipe appear again

#### Scenario: Downpipe taller than the storey

- **WHEN** a downpipe's top is above its storey's walls
- **THEN** the framed view of that storey includes the top

#### Scenario: Downpipe below the storey floor

- **WHEN** a downpipe's bottom is below its storey's floor
- **THEN** the framed view of that storey includes the bottom

#### Scenario: Outlying downpipe

- **WHEN** a downpipe stands outside the walls, slabs and rooms
- **THEN** the 3D views and walk entry include it in the framed bounds

#### Scenario: Added gutter in Diff

- **WHEN** a revision adds a gutter and Diff mode is on
- **THEN** the changes panel lists the gutter as added, and it is drawn in the added colour

#### Scenario: Removed downpipe in Diff

- **WHEN** a revision removes a downpipe and Diff mode is on
- **THEN** the downpipe is drawn as a removed ghost from the base model

### Requirement: Effect styles stay responsive

A style that draws through an effect (`blueprint`, `drawing-wash`, `drawing-shade`) SHALL be able to draw its effect, while the
camera is moving, at a pixel ratio no higher than the one the URL gives (`?moving=<ratio>`), and SHALL
return to the display's pixel ratio once the camera has been still for 150 ms. With no `moving` the limit
is 2, the most the display's ratio can be, so nothing is reduced. Labels, dimensions and measure markers
SHALL be drawn at the display's pixel ratio throughout. `plan` and `ifc`, and snapshots, SHALL be
unaffected. A snapshot SHALL always be drawn at the full pixel ratio.

#### Scenario: Moving the camera

- **WHEN** the viewer is opened with `?moving=1` and the camera moves in an effect style (`blueprint`, `drawing-wash` or `drawing-shade`) on a display at a pixel ratio of 1.5
- **THEN** the effect's render targets are at most 1 device pixel per CSS pixel while it moves

#### Scenario: No `moving`

- **WHEN** the camera moves in an effect style with no `moving` parameter
- **THEN** the effect's render targets stay at the display's pixel ratio

#### Scenario: Camera at rest

- **WHEN** the camera has not moved for 150 ms
- **THEN** the effect's render targets are back at the display's pixel ratio and the next frame is drawn at it

#### Scenario: Overlays stay crisp

- **WHEN** the camera is moving and a room label is shown
- **THEN** the label is drawn at the display's pixel ratio, not at the effect's reduced one

#### Scenario: Other styles

- **WHEN** the style is `plan` or `ifc`
- **THEN** the camera's motion changes nothing about how the frame is drawn

### Requirement: The viewer draws only when the picture can have changed

In every style the viewer SHALL NOT redraw the canvas on a tick where nothing that could change the
picture has happened, and the canvas SHALL show the scene as it is once the viewer is quiet.

#### Scenario: At rest

- **WHEN** the viewer has shown a picture and nothing has changed for a second
- **THEN** no frame is drawn

#### Scenario: A change

- **WHEN** the camera moves, a switch is toggled, a storey, revision or style is chosen, or the window is resized
- **THEN** once the viewer is quiet, a frame drawn afresh from the scene equals what the canvas shows, in every style

#### Scenario: The sharp frame after motion

- **WHEN** the camera stops after moving in an effect style (`blueprint`, `drawing-wash` or `drawing-shade`)
- **THEN** a frame is drawn at the display's pixel ratio without any other change or input

### Requirement: Viewer styles

The viewer SHALL have five styles, identified by `plan`, `ifc`, `blueprint`, `drawing-wash` and `drawing-shade`. `plan` SHALL be the default in the interactive viewer and `ifc` the default in
snapshots (`?snapshot=1`). `?style=<id>` SHALL choose the style at startup in either mode, and a
`style` value that is none of the five SHALL be ignored, giving the default, except that `?style=measured`, the old id of
`drawing-wash`, SHALL choose `drawing-wash`. The `plan` style SHALL
keep the look it had without this requirement, with the ground grid added (see _Grids lie at the
ground level_): every pixel of a `plan` picture that the grid does not touch SHALL be as it was. So
SHALL the `ifc` style except for where its grid lies: every pixel of an `ifc` picture that its grid
does not touch SHALL be as it was.

#### Scenario: Interactive default

- **WHEN** the viewer is opened with no `style` parameter and not as a snapshot
- **THEN** it is in `plan` style

#### Scenario: Snapshot default

- **WHEN** the viewer is opened with `?snapshot=1` and no `style` parameter
- **THEN** it is in `ifc` style

#### Scenario: A style is forced

- **WHEN** the viewer is opened with `?style=blueprint`, `?style=drawing-wash` or `?style=drawing-shade`, with or without `snapshot=1`
- **THEN** the viewer is in that style

#### Scenario: Unknown style

- **WHEN** the viewer is opened with `?style=watercolour`
- **THEN** the viewer is in the default style for its mode, as if `style` were omitted

#### Scenario: Dropped style

- **WHEN** the viewer is opened with `?style=tiltshift`
- **THEN** the viewer is in the default style for its mode, as for any other unknown value

#### Scenario: Rendered snapshots differ only at the grid

- **WHEN** `render` takes the 3D snapshots of a model
- **THEN** they are taken in `ifc` style, and differ from those taken before the other styles existed only where the grid is drawn, because the grid plane now lies at the ground level; the building, the ground and every other pixel are as they were

#### Scenario: Sketch has no grid, and does not depend on one

- **WHEN** a model is shown in `drawing-wash` style, which draws no grid
- **THEN** the picture does not depend on where the grid plane lies, so moving it to the ground level changes no pixel of it

### Requirement: Style selector

The viewer SHALL provide a **Style** selector listing the five styles by name, showing the current
style. Choosing a style SHALL change the viewer to it at once
without reloading the model, and SHALL NOT change the camera, the shown storeys, the shown revision,
Diff, Transparency, or the value of any switch, except that the **Ground** switch reads off, and is
disabled, while `blueprint` is chosen (_Ground switch with blueprint_) and returns to its value when
another style is chosen. The URL SHALL follow the choice: `style=<id>` SHALL be
set while a style other than the mode's default is chosen and removed when the default is chosen.
The selector SHALL have a visible **Style** label and show the current style's description beneath
it. It SHALL show a choice at once, even while an earlier choice is still being applied, and when
several choices are made in quick succession only the last SHALL be drawn. A choice made with the
pointer, or by script, SHALL leave the selector without keyboard focus, so the viewer's keyboard
shortcuts work. The selector SHALL NOT be drawn in snapshots, where the UI is hidden.

#### Scenario: Selector present

- **WHEN** the viewer shows its controls
- **THEN** the **Style** selector lists `plan`, `ifc`, `blueprint`, `drawing-wash` and `drawing-shade` and shows the current style

#### Scenario: Selector position

- **WHEN** the viewer shows its controls
- **THEN** the **Style** selector sits in the Model section, below the Levels slider and above the Room Labels switch

#### Scenario: Switching at runtime

- **WHEN** the user chooses **Blueprint** with a model, a revision, a camera pose and a storey choice in place
- **THEN** the building is drawn in the blueprint style and the model is not reloaded, and the camera pose, shown storeys, revision and Diff are as they were

#### Scenario: Switching to measured at runtime

- **WHEN** the user chooses **Drawing - Wash** with a model, a revision, a camera pose and a storey choice in place
- **THEN** the building is drawn in the Drawing - Wash style and the model is not reloaded, and the camera pose, shown storeys, revision and Diff are as they were

#### Scenario: Switching back restores the look

- **WHEN** the user chooses `ifc`, then `plan`
- **THEN** the picture is identical to the plan picture before the first choice

#### Scenario: The URL follows

- **WHEN** the user chooses **Blueprint**
- **THEN** the URL says `style=blueprint`, and reloading that URL opens in blueprint style

#### Scenario: The URL follows the measured choice

- **WHEN** the user chooses **Drawing - Wash**
- **THEN** the URL says `style=drawing-wash`, and reloading that URL opens in Drawing - Wash

#### Scenario: Choosing the current style

- **WHEN** the user chooses the style already in use
- **THEN** nothing changes

#### Scenario: Quick choices

- **WHEN** the user steps the selector through several styles faster than they are applied
- **THEN** the selector always shows the latest choice, and the viewer ends in that style

#### Scenario: Shortcuts after a choice

- **WHEN** the user chooses a style with the pointer and then presses Up or Down
- **THEN** the storeys step, as they do before a style is chosen

#### Scenario: A style kept across a model change

- **WHEN** the user has chosen a style and then shows another model
- **THEN** the new model is drawn in the chosen style

### Requirement: Styles keep materials created later

A style SHALL apply to every material the viewer draws with, including those created after the model
loads, such as the faded copies Transparency makes and the stair materials, and a style change SHALL
apply to every such material.

#### Scenario: Transparency in another style

- **WHEN** Transparency is on and the user chooses a different style
- **THEN** the faded elements are drawn in the new style, with no element left in the old one

#### Scenario: Transparency turned on after a switch

- **WHEN** the user chooses a style and then turns Transparency on
- **THEN** the faded elements are in the chosen style

### Requirement: Blueprint style

The `blueprint` style SHALL draw the model as a blueprint print. The paper SHALL be blue, lighter
at the centre of the picture than at its edges, with a drafting grid in metres drawn on the ground
plane at the model's ground level (see _Grids lie at the ground level_), and only on that plane:
no grid is drawn on an upright plane, or anywhere the ground is not seen. The paper SHALL have no
pale halo around the building. The building's surfaces SHALL be flat and unlit, each element class (walls, slabs,
roofs, openings and so on) in its own tone of blue lighter than the paper, with silhouettes and
creases in near-white line-work. Silhouettes SHALL be about 2.5 CSS pixels wide and creases about
1.5, at every pixel ratio, and anti-aliased. The IFC's ground SHALL NOT be drawn: the drafting grid
stands in for it. The line-work SHALL be found from the building as drawn, cut by the same storey
sweep as the colour picture, and SHALL still draw on a canvas wider than the GPU's texture limit. The hidden-line dashes SHALL
run along the edge they draw, whatever its direction on the screen.

#### Scenario: Blueprint picture

- **WHEN** a model is shown in `blueprint` style
- **THEN** the background is blue paper, darker at the edges, with a grid on the ground, and the walls, slabs and openings are flat blue fills of their own colours outlined in near-white line

#### Scenario: Elevation

- **WHEN** the model is shown in `blueprint` style from the front, as an elevation
- **THEN** the paper behind the building is plain blue, with no drafting grid drawn over it

#### Scenario: Line width follows the pixel ratio

- **WHEN** the same view is drawn at pixel ratios 1 and 2 in `blueprint` style
- **THEN** a silhouette is about 2.5 CSS pixels wide in both

#### Scenario: Diff in blueprint

- **WHEN** Diff is on in `blueprint` style
- **THEN** added elements are green and changed elements are yellow

#### Scenario: Deterministic

- **WHEN** the same view is drawn twice in `blueprint` style
- **THEN** the two pictures are identical

### Requirement: Transparency in blueprint

While Transparency is on in `blueprint` style, the edges of what stands behind the building's shell
(doors, glazing, frames, stairs, furniture, sanitary ware and structure) SHALL be drawn as dashed
lines under the visible line-work. Transparency SHALL be read from the viewer's switch and not
inferred from material opacities, so no dashed line is left once Transparency is turned off, or
once a storey is hidden and shown again with Transparency never on.

#### Scenario: Hidden lines

- **WHEN** Transparency is turned on in `blueprint` style
- **THEN** the picture changes, and drawing the same view twice gives the same picture

#### Scenario: Transparency off again

- **WHEN** Transparency is turned on and then off in `blueprint` style
- **THEN** the picture is identical to one drawn without Transparency ever having been on

#### Scenario: A storey hidden and shown

- **WHEN** a storey is hidden and then shown again in `blueprint` style with Transparency never on
- **THEN** the picture is identical to the one before, with no hidden lines

### Requirement: Ground switch with blueprint

The **Ground** switch SHALL be disabled and shown off, with a visible note that says the drafting
grid is drawn instead (the switch is described by the note), while the style is `blueprint`, and
SHALL be enabled again, with the value it had, when another style is chosen.

#### Scenario: Ground in blueprint

- **WHEN** the viewer is in `blueprint` style
- **THEN** the **Ground** switch is disabled and off, with a note that says why, and the viewer reports no drawn ground

#### Scenario: Leaving blueprint

- **WHEN** the user then chooses `ifc`
- **THEN** the **Ground** switch is enabled, and on again unless it was turned off

### Requirement: Grids lie at the ground level

The grid of the `ifc` and `plan` styles (the viewer's grey grid) and the blueprint's drafting grid
SHALL lie at the model's ground level: `building.groundLevel` (mm on the datum of storey `elevation`), or the datum, 0,
when the model omits it, which is the level of the top face of the IFC's ground. They SHALL NOT lie at
the lowest point of the model or of what is shown, and SHALL NOT move when storeys are shown or hidden,
when the Ground switch changes, when Transparency or Diff changes, or when the style is switched; both
SHALL use the same height. Choosing another model or revision SHALL move them to its ground level. The
`plan` style SHALL draw the same grid as `ifc`, at the same height and with the same behaviour. The
Drawing styles draw no grid. The viewer's grid SHALL read as lines on the ground: with the
ground drawn it SHALL be seen over the ground, and with the ground off it SHALL be seen where the ground
would be. It SHALL NOT flicker or fight with the ground or with a floor slab at the same level, SHALL NOT
be drawn over a floor inside the building, and SHALL be seen from above only, so that from below the
ground it is not drawn over the walls and floors above it.

#### Scenario: A model with no ground level

- **WHEN** the example cottage, which omits `groundLevel`, is shown in `ifc`, `plan` or `blueprint` style
- **THEN** the grid lies at height 0, the top face of the ground and of the ground floor's slab, and no grid line is drawn over the floor inside

#### Scenario: A model with a ground level and a basement

- **WHEN** a model with `groundLevel` -600 and a basement storey at -2550 is shown in `ifc` or `plan` style
- **THEN** the grid lies at -0.6 m, on the ground at street level, not under the basement

#### Scenario: Hidden storeys

- **WHEN** only the basement is shown, or only the attic, or the storey selection changes
- **THEN** the grid stays at the ground level, and does not move

#### Scenario: Blueprint

- **WHEN** a model is shown in `blueprint` style, with every storey shown or with the lowest storey hidden
- **THEN** the drafting grid lies at the same height as the viewer's grid (`ifc` and `plan`), the model's ground level, and is drawn on the ground plane only

#### Scenario: Plan

- **WHEN** a model is shown in `plan` style, from above and from a corner, with the ground on and off
- **THEN** the viewer's grid is drawn at the ground level, as lines on the ground, as in `ifc`

#### Scenario: Ground on and off

- **WHEN** the `ifc` or `plan` style is shown with the ground on and then with `?ground=0`
- **THEN** the grid is seen as lines over the ground in the first and over the same place in the second, and is at the same height in both

#### Scenario: Floors and below the ground

- **WHEN** the `ifc` or `plan` style is shown from above with the ground floor's slab at the ground level, and then from below the ground
- **THEN** a floor shows no grid line over it, and from below no grid is drawn over the building

#### Scenario: Measured draws no grid

- **WHEN** a model is shown in a Drawing style, with every storey shown or with the ground hidden
- **THEN** no grid is drawn, and the picture does not depend on the height of the grid plane

### Requirement: Blueprint drafting grid follows the ground

The blueprint's drafting grid SHALL be drawn on the ground plane only, seen from above only, and
SHALL keep the floor grid at every camera height and zoom: it SHALL NOT be switched off as the view
lowers, and SHALL NOT fade by where the camera looks. Its lines SHALL converge to the horizon, and
each level SHALL fade as its cells, in that direction of the screen, approach the size of a pixel.

#### Scenario: Grid at eye level

- **WHEN** a model is shown in `blueprint` style from a camera just above the ground plane, looking along the ground
- **THEN** the drafting grid is drawn on the ground below the horizon, its lines converging to it, and no grid line is drawn above the horizon or over the building

#### Scenario: Grid when zoomed in

- **WHEN** the user zooms in close in `blueprint` style, keeping the camera pointed at the same place
- **THEN** the drafting grid stays on the ground plane and covers the ground across the picture, with no band of ungridded paper in the foreground

#### Scenario: From below the ground

- **WHEN** a model is shown in `blueprint` style from below its ground level
- **THEN** no drafting grid is drawn

### Requirement: Overlays stay crisp in every style

Room labels, furnishing labels, dimensions, the compass, constraint labels and lines, measure
markers and every other overlay SHALL be drawn after a style's effect, over it, in front of the
building, and SHALL NOT be blurred, tinted, hatched or otherwise changed by it.

#### Scenario: Labels in sketch

- **WHEN** room labels are on and the viewer is in `drawing-wash` style
- **THEN** the labels are as sharp and as coloured as in `ifc` style

#### Scenario: Labels in blueprint

- **WHEN** room labels are on and the viewer is in `blueprint` style
- **THEN** the labels are drawn in the plan's label ink, not tinted blue and not in the line-work colours

#### Scenario: Constraints in an effect style

- **WHEN** constraint labels and spans are on in `blueprint` or `drawing-wash` style
- **THEN** they are drawn as they are in `ifc` style

#### Scenario: Measurement in another style

- **WHEN** a measurement is shown in `drawing-wash` style
- **THEN** its markers, line and readout are drawn plainly over the picture

### Requirement: Effects follow the viewport

A style's effect SHALL fill the viewport at the display's pixel ratio, SHALL follow a resize of the
viewer, and SHALL release its resources when the style is left or the viewer is closed. A style with
no effect SHALL draw exactly as it did before effects existed.

#### Scenario: Resize

- **WHEN** the viewer's window is resized while `blueprint` style is on
- **THEN** the picture fills the new size, with no stretching or stale margin

#### Scenario: Leaving an effect style

- **WHEN** the user chooses `plan` after `drawing-wash`
- **THEN** the picture is identical to one that had never used `drawing-wash`

### Requirement: Sun control

The viewer SHALL offer a Sun switch and a slider running from east through south to west, with visible labels at both ends and the middle and no clock time. Turning the switch on
SHALL light the model from the middle of the arc; the slider SHALL set the sun's position along it.
The arc SHALL use `site.northAngle` when present and plan north otherwise. The sun SHALL be off by
default.

#### Scenario: Off by default

- **WHEN** the viewer opens with no sun setting in the URL
- **THEN** the Sun switch is off and the picture is lit as it is without this change

#### Scenario: Turning the sun on

- **WHEN** the user turns the Sun switch on
- **THEN** the building is lit from the south, the middle of the arc

#### Scenario: Turning the sun on from another style

- **WHEN** a style other than the default is shown and the user turns the Sun switch on
- **THEN** the style stays where it is and the sun lights its picture

#### Scenario: Moving the slider

- **WHEN** the user moves the sun slider from its east end to its west end
- **THEN** the lit facade moves from the building's east side to its west side, and the ground
  shadow moves from the west side to the east side

#### Scenario: Turned model

- **WHEN** the model's `northAngle` is 153 and the slider is at its middle
- **THEN** the ground shadow falls on the building's true-north side, not its plan-north side

#### Scenario: Sun slider arrow keys

- **WHEN** the Sun slider has focus and the user presses an arrow key
- **THEN** the slider moves the sun and the storey and revision selections do not change

#### Scenario: Another style shown

- **WHEN** the sun is on and the user switches styles
- **THEN** the Sun switch still reads On, `?sun=` stays in the URL, and the new style draws its
  own look lit by the sun

#### Scenario: Turning the sun off

- **WHEN** the user turns the Sun switch off
- **THEN** the `sun` parameter is removed from the URL, the picture returns to today's light, and
  the style stays where it is

### Requirement: Sun URL value

The URL SHALL carry the sun as `?sun=<0..1>`, with 0 at east, 0.5 at south and 1 at west. A present, non-empty, finite value SHALL enable the sun at that position, clamped; an
invalid value SHALL be removed and leave the sun off. `?sun=` SHALL NOT change the style: the
viewer opens in the style it would without the parameter, with the sun on. Changing the control
SHALL update the URL without reloading.

#### Scenario: A shared link

- **WHEN** the viewer is opened with `?style=ifc&sun=0.75`
- **THEN** it shows the `ifc` style with the sun three quarters of the way from east to west, and the slider reads that position

#### Scenario: Sun value alone

- **WHEN** the viewer is opened with `?sun=0.75` and no `?style=`
- **THEN** it opens in the normal default style with the sun on, showing that style's sunlit
  picture

#### Scenario: Explicit style wins

- **WHEN** the viewer is opened with `?style=plan&sun=0.75`
- **THEN** it shows the `plan` style lit by the sun at that position

#### Scenario: South-east end

- **WHEN** the URL has `?style=ifc&sun=0`
- **THEN** the sun is on at east, not off, and the slider reads its east end

#### Scenario: Invalid value

- **WHEN** the URL has `?sun=afternoon` or an empty `?sun=`
- **THEN** the parameter is removed and the sun is off

#### Scenario: Out-of-range value

- **WHEN** the URL has `?sun=2` or `?sun=-1`
- **THEN** the URL is rewritten to `?sun=1` or `?sun=0` and the sun sits at that end of the arc

#### Scenario: Turning the sun off

- **WHEN** the user turns the Sun switch off
- **THEN** the `sun` parameter is removed from the URL

### Requirement: Sun and shadows

With the sun on, the viewer SHALL light the building from the sun's direction and draw cast
shadows: the building and the ground SHALL receive them and the building SHALL cast them. Lit and
unlit ground SHALL be measurably distinct. The light SHALL warm and dim toward the ends of the arc.
The sun SHALL also bring a shadowless bounce fill, a cool sky above and a warm ground below, so a
surface the sun's shadow covers stays readable instead of falling to ambient alone. Each style
SHALL draw the sun in its own look: `ifc` with full lighting, `plan` and `blueprint`
with their flat fills, and the Drawing styles with their tints lit by the sun. Where the ground is cut away over a sunken area, the ground's drawn
shadow SHALL stop at the cut edge in every style that draws one, and in the styles that light their
surfaces (`ifc`, `plan`, the Drawing styles) the surfaces of the excavation SHALL take the sun's
shadow directly rather than a shadow drawn at the ground level; `blueprint` SHALL stay flat and
draw no shadow over the excavation. With the sun off, every style SHALL draw the picture it draws
today.

#### Scenario: Sunlight and shadow

- **WHEN** any style is shown with the sun on
- **THEN** one side of the building is lit and it casts a shadow onto visibly darker ground

#### Scenario: Morning and afternoon light

- **WHEN** the slider is near either end of the arc rather than its middle
- **THEN** the light is warmer and dimmer than at midday

#### Scenario: Shaded interior

- **WHEN** a floor is shown alone with the sun on and the floor above it hidden
- **THEN** its interior is lifted by the bounce fill and is readable rather than almost black

#### Scenario: Every style lit

- **WHEN** the user switches between `ifc`, `plan`, `blueprint`, `drawing-wash` and `drawing-shade` with the sun on
- **THEN** each style draws its own look lit by the sun and a ground shadow where the building
  blocks it; the bounce fill reaches every style, but lifts only the styles that keep their
  lighting (`ifc`, `plan`, the Drawing styles), so `blueprint`'s flat fills stay unchanged

#### Scenario: Ground cut over a sunken area

- **WHEN** the ground is cut away over a sunken slab and the sun's shadow falls across it
- **THEN** the ground's drawn shadow ends at the cut edge; in `ifc`, `plan` and the Drawing styles
  the sunken floor and walls are shadowed by the sun itself, and `blueprint`'s flat fills
  stay unchanged

#### Scenario: Turning the sun off

- **WHEN** the user turns the Sun switch off in any style
- **THEN** the picture returns exactly to that style's no-sun picture

### Requirement: Shadow casters and receivers

With the sun on, glazing SHALL NOT cast a shadow, the Diff ghost SHALL NOT cast, and geometry of a
shown storey cut by the section plane SHALL NOT cast. A storey hidden by the storey selector or the
Roof notch SHALL remain invisible but SHALL still cast its full silhouette, as if it were shown, so
sunlight does not enter a shown floor through the ceiling or roof above it. Labels, constraint
marks, measurements and outlines SHALL neither cast nor receive. The external ground — the terrain
and any ground, grass or soil slab — SHALL receive shadows and SHALL NOT cast them. Transparency
SHALL NOT change which elements cast: a faded element casts its full silhouette.

#### Scenario: Glazing

- **WHEN** the building has glazing and the sun is on
- **THEN** sunlight passes through the glazing and the glazing casts no shadow

#### Scenario: Glazing in a hidden storey

- **WHEN** a hidden storey's glazing lies between the sun and a shown floor
- **THEN** sunlight passes through it, as through glazing in a shown storey

#### Scenario: Section plane

- **WHEN** a storey is shown alone and its resting section plane cuts a downpipe that runs through
  the floor above
- **THEN** the cut-away part of the downpipe casts no shadow

#### Scenario: Diff ghost

- **WHEN** Diff is on and a removed element is drawn as a ghost
- **THEN** the ghost casts no shadow

#### Scenario: Hidden storey

- **WHEN** a storey is hidden by the storey selector or the Roof notch
- **THEN** it is not drawn, but its full silhouette still casts a shadow, so the floor below is shaded
  as if it were there

#### Scenario: Stray instance copies

- **WHEN** a hidden unit's items carry duplicate instance copies placed outside the elements
- **THEN** only the elements themselves cast, with no detached bars on the ground from the copies

#### Scenario: Structural members in a hidden storey

- **WHEN** a hidden unit contains roof truss members, whose geometry the fragments hand over as a
  displaced instance copy
- **THEN** the shadow is the silhouette of the walls, slab and roof that enclose them, with no
  detached bars on the ground from the members

#### Scenario: Overlays

- **WHEN** labels, constraint marks or measurements are shown with the sun on
- **THEN** they are drawn as before and neither cast nor receive a shadow

#### Scenario: External ground surfaces

- **WHEN** the sun is on and a model has a grass or soil slab
- **THEN** sunlight falls on it and it casts no shadow of its own

#### Scenario: Transparency

- **WHEN** Transparency is on with the sun
- **THEN** the shadow is the faded elements' full silhouette

### Requirement: Shadow extent follows the shown model

The viewer SHALL draw complete shadows over the whole model, shown or hidden, and the ground around
it. Switching to a revision or rebuilding a model that changes the extent SHALL keep every shadow
complete. Showing or hiding a storey SHALL NOT cut off or shrink the shadows of the storeys that
remain.

#### Scenario: Larger revision

- **WHEN** the user switches to a revision whose footprint extends beyond the one shown
- **THEN** the new extent's shadows are drawn without being cut off

#### Scenario: Wider rebuild

- **WHEN** a shown model is rebuilt with a wider footprint
- **THEN** the rebuilt model's shadows cover the new footprint

#### Scenario: Hiding a storey

- **WHEN** the user hides a storey
- **THEN** its geometry leaves the picture but its silhouette stays in the shadow, and the shadows
  of the storeys that remain are complete

### Requirement: The sun is deterministic

The sun's position, colour and shadows SHALL NOT depend on the clock and SHALL NOT animate on their
own. The same model opened twice with the same `?sun=` SHALL draw identical pictures.

#### Scenario: Reproducible picture

- **WHEN** the same model is opened twice with the same `?sun=`
- **THEN** both pictures are identical

#### Scenario: Snapshot without the sun

- **WHEN** a snapshot is taken with no `?sun=`
- **THEN** it is identical to a fresh load with no sun parameter

#### Scenario: Snapshot with the sun

- **WHEN** a snapshot is taken with `?snapshot=1&sun=0.75`
- **THEN** the sun and shadows are drawn, two runs are identical, and no Sun switch or slider is
  shown

### Requirement: Camera follows the URL

The viewer SHALL write the camera to the URL as `camera` and, while orthographic, `proj=ortho`,
once the camera has been still for about a quarter of a second, whatever moved it. Position and
target SHALL be rounded to a micrometre, which keeps the Top view's heading, and zoom to six
significant figures. The zoom SHALL not depend on the window's size history, and the commas SHALL
be written as commas. The write SHALL replace `view`, SHALL NOT reload the page, and SHALL NOT add
a history entry.

#### Scenario: Moving the camera

- **WHEN** the user pans, zooms or orbits and lets go
- **THEN** the URL's `camera` holds the camera's position, target and, if orthographic, zoom, and `proj=ortho` is present only if the camera is orthographic

#### Scenario: A readable address

- **WHEN** the URL has been written after a move
- **THEN** the address bar shows `camera=` followed by the numbers separated by commas, not percent-encoded

#### Scenario: A shared link reopens the view

- **WHEN** the URL written after a move is opened in a new page
- **THEN** the camera has the same position, target, zoom and projection as when it was written

#### Scenario: A resized window

- **WHEN** the window is resized, the user zooms an orthographic view, and the URL is opened in a new page
- **THEN** the new page shows the same height at the target as the page the URL was written from

#### Scenario: A turned plan

- **WHEN** a model with a `northAngle` is in its Top view, the user zooms, and the URL is opened in a new page
- **THEN** the new page's plan is turned the same way, to within half a degree

#### Scenario: A camera snap

- **WHEN** the user chooses a camera snap
- **THEN** the URL holds the snap's resulting camera and no `view`

#### Scenario: Snapshot and first-person mode

- **WHEN** the viewer is in snapshot mode, or the First Person switch is on
- **THEN** the URL's `camera` and `proj` are not written

#### Scenario: Another model is framed

- **WHEN** the URL carries `camera` from the last model and the user chooses another model
- **THEN** the new model is framed as for any model change, the URL drops the last model's camera at once, and it then follows the new camera

#### Scenario: A model that did not open

- **WHEN** the URL names a model that fails to load and the user chooses another model
- **THEN** the other model is framed as usual and does not take the URL's camera

### Requirement: Camera projection and zoom in the URL

An orthographic zoom in `?camera=` SHALL be measured against the frustum the camera starts with, so
a window of any size history shows the same height at the target. `?proj=` without `?camera=` SHALL
be removed from the URL, and any `?proj=` value other than `ortho` SHALL mean perspective. A zoom in
a perspective `?camera=` SHALL be ignored.

#### Scenario: Zoom in a perspective camera

- **WHEN** the viewer is opened with seven numbers in `camera` and no `proj`
- **THEN** the camera is perspective and the zoom is ignored

#### Scenario: Projection alone

- **WHEN** the viewer is opened with `?proj=ortho` and no `camera`
- **THEN** it shows the requested `view`, and the URL no longer has `proj`

### Requirement: Orthographic switch

The Camera section SHALL have an Orthographic switch that reads On while the camera is orthographic.
Changing it SHALL change the camera's projection and keep its direction, its target and the height
of the view at the target. It SHALL follow the camera's projection after a camera snap or a URL
camera, and SHALL be disabled in first-person mode.

#### Scenario: To perspective

- **WHEN** the camera is orthographic and the user turns the switch off
- **THEN** the camera is perspective, looking the same way at the same target, and the height of the view at the target is unchanged

#### Scenario: Back to orthographic

- **WHEN** the user turns the switch off and on again
- **THEN** the camera is orthographic again with the same direction, target and zoom as before, and the URL says so

#### Scenario: A snap chooses its own projection

- **WHEN** the switch is off and the user chooses a camera snap
- **THEN** the camera takes the snap's orthographic projection and the switch reads On

#### Scenario: First-person mode

- **WHEN** the First Person switch is on
- **THEN** the Orthographic switch is visible, reads Off and is disabled

### Requirement: Drawing - Wash style

The `drawing-wash` style SHALL draw the model as a ruled architectural drawing on cream paper: flat pale tints per element class, darker than the paper and lighter than the ink; line-work in three weights (silhouettes heaviest, class changes medium, creases and texture finest); a faint paper grain; and no drafting grid. Lines SHALL vary in width and ink density across the sheet, as a pen does, drifting at most a pixel off true, along the model's own surfaces, and run on past the corner where they end (see _Overshoots in the Drawing styles_). Tints and line-work SHALL depend only on position, never on time, and line widths SHALL be in CSS pixels.

#### Scenario: Measured picture

- **WHEN** a model is shown in `drawing-wash` style
- **THEN** the background is cream paper with no grid, surfaces are flat pale tints of their own rather than the IFC's colours, edges are ruled dark lines, and a roof shows tile courses

#### Scenario: Line width follows the pixel ratio

- **WHEN** the same view is drawn at pixel ratios 1 and 2 in `drawing-wash` style
- **THEN** a silhouette is the same width in CSS pixels in both

#### Scenario: No drafted brickwork

- **WHEN** a wall is shown in `drawing-wash` style
- **THEN** it carries no brick coursing or other texture the model does not record, only its tint and its edges

#### Scenario: Ruled by hand

- **WHEN** a building is shown in `drawing-wash` style
- **THEN** the lines swell and thin across the sheet, and no line wobbles

#### Scenario: Elevation

- **WHEN** the model is shown in `drawing-wash` style from the front, as an elevation
- **THEN** the paper behind the building is plain cream paper, and no dimension string or title block is printed

#### Scenario: Diff in measured

- **WHEN** Diff is on in `drawing-wash` style
- **THEN** added elements are green, changed elements are yellow and removed elements are red, each readable against the cream paper

#### Scenario: Deterministic

- **WHEN** the same view is drawn twice in `drawing-wash` style
- **THEN** the two pictures are identical, and the lines do not move between frames

#### Scenario: Sun in measured

- **WHEN** the sun is switched on in `drawing-wash` style
- **THEN** the picture changes: the building's pale fills are shaded by the sun's light, while with the sun off they stay flat

### Requirement: Overshoots in the Drawing styles

In the Drawing styles, where an edge of the model's geometry ends at a corner and is drawn, its line SHALL run on past the corner along its own direction, at its own weight, by a proportion of the edge's length in the model up to a limit, fading as it goes. It SHALL NOT run on where another edge carries on from it at a shallow turn (a faceted curve) or where it ends on the middle of another edge (a T-joint), and SHALL be hidden where something nearer stands in front of it. On screen a stub SHALL be at least 4 CSS px long for a silhouette (a little less for the finer weights) and at most 120 CSS px. Transparency's hidden lines and the cut a storey section makes SHALL have no overshoots.

#### Scenario: A line runs on past its corner

- **WHEN** a wall standing alone is shown in a Drawing style with one of its corners in view, and its edge there is drawn
- **THEN** the pixels just past the corner, along that edge's direction, are inked, and pixels a few CSS pixels to the side of that run are paper

#### Scenario: A long edge, close up

- **WHEN** the camera stands close to a long wall in a Drawing style, so the far end of an edge that ends at a visible corner is behind the camera
- **THEN** that edge still runs on past the corner

#### Scenario: No overshoot inside a line

- **WHEN** a faceted curve, or a line that ends on the middle of another line, is shown in a Drawing style
- **THEN** no line runs on between the facets of the curve, or past the other line at the joint

### Requirement: Transparency in the Drawing styles

While Transparency is on in a Drawing style, the edges of what stands behind the building's shell (doors, glazing, frames, stairs, furniture, sanitary ware and structure) SHALL be drawn as dashed lines under the visible line-work. Transparency SHALL be read from the viewer's switch and not inferred from material opacities, so no dashed line is left once Transparency is turned off.

#### Scenario: Hidden lines

- **WHEN** Transparency is turned on in a Drawing style
- **THEN** dashed ink appears that the same view without Transparency lacks, and drawing the same view twice gives the same picture

#### Scenario: Transparency off again

- **WHEN** Transparency is turned on and then off in a Drawing style
- **THEN** the picture is identical to one drawn without Transparency ever having been on

### Requirement: Two drawing styles

The viewer SHALL have two drawing styles, Drawing - Wash (`drawing-wash`) and Drawing - Shade
(`drawing-shade`), in place of the single `measured` style, five styles in all. Both SHALL draw the
same ruled drawing on the same paper, with the same line-work, overshoots, pigment pooling,
ground line, sun, Transparency and Diff behaviour, and differ only in their fills. Drawing - Wash
SHALL tint each class its own hue. Drawing - Shade SHALL fill every class in one warm grey, in steps of
lightness with no tints, SHALL tell classes apart by texture in the fill where lightness runs close
(hatching on grass and bare earth, a glint on glass, courses on walls and coverings, grain on timber, stipple on slabs and the ground), and SHALL NOT enrich the
pigment's colour. A wall covering SHALL show in both, in Shade as the grey of its own lightness. `?style=measured`
SHALL open Drawing - Wash.

#### Scenario: Shade draws a section as an architect's sheet

- **WHEN** Drawing - Shade shows a building cut at a storey
- **THEN** the tops of the cut walls, and the inside of any solid the plane opens, are solid ink, and
  their cut edges are heavier than a silhouette

#### Scenario: Shade is lit softly, with highlights

- **WHEN** the sun is on in Drawing - Shade
- **THEN** its faces are shaded with soft tone as in Drawing - Wash, with no ruled hatching of the shade, and the faces turned to the sun are lifted toward the paper's white

#### Scenario: Shade draws the sheet's furniture

- **WHEN** Drawing - Shade is shown
- **THEN** the north arrow is drawn over the picture, whether the labels are on or off, as a plain ink
  arrow with its N; no title block is drawn, and no other style shows the arrow with the labels off

#### Scenario: Wash takes a gentler version

- **WHEN** a building is cut at a storey in Drawing - Wash
- **THEN** the tops of the cut walls are a warm brown ink, the faces turned to the light are lifted toward
  the paper's white, and the fills and the pigment's pooling are as they were

#### Scenario: Both styles are listed

- **WHEN** the Style selector is opened
- **THEN** it lists Drawing - Wash and Drawing - Shade, and choosing either draws the model without reloading it

#### Scenario: The old id still works

- **WHEN** the viewer is opened with `?style=measured`
- **THEN** it opens in Drawing - Wash, and the URL then says `style=drawing-wash`

#### Scenario: Switching between them

- **WHEN** the style is switched from Drawing - Wash to Drawing - Shade and back
- **THEN** each draws its own colours, and neither is drawn in the other's

### Requirement: The viewer recognises a covering

The viewer SHALL recognise a material of one of the colours the model's walls name as a covering,
whatever the colour, and SHALL not treat it as a material of no kind. The sun SHALL let a covering cast and receive
as its wall does.

#### Scenario: A covering of any colour is recognised

- **WHEN** coverings are red in one model and green in another
- **THEN** the viewer treats both as coverings and neither as a wall

### Requirement: The viewer shows a wall's covering

In the Drawing styles a covering SHALL be filled in the wall tint, pushed toward its own colour in
Drawing - Wash and toward the grey of its own lightness in Drawing - Shade, with the style's lines
and pigment treatment. The `ifc` style SHALL show the covering's
own colour. The `plan` and `blueprint` styles SHALL hide coverings and draw the wall as
they do now. The `exterior=0` URL switch SHALL remove coverings from every style, and
`exterior=1` (the default) show them.

#### Scenario: The Drawing styles tint the covered face

- **WHEN** a model with a green covering is viewed with `style=drawing-wash`
- **THEN** the covered face is green-tinted and the uncovered faces keep the stone tint

#### Scenario: Shade shows the covering as a darker grey

- **WHEN** the same model is viewed with `style=drawing-shade`
- **THEN** the covered face is a darker grey than the uncovered faces, with no green

#### Scenario: The switch hides coverings

- **WHEN** the same model is viewed with `exterior=0`
- **THEN** no covering is drawn and the walls show their own tint

#### Scenario: Other styles are unchanged

- **WHEN** the model is viewed with `style=plan` or `blueprint`
- **THEN** no covering is drawn and the picture is the same as without it

#### Scenario: The sun treats a covering as its wall

- **WHEN** the sun is on and a wall is covered
- **THEN** its shadow is the same as the uncovered wall's

### Requirement: Chimney presentation

The viewer SHALL recognise a chimney's colour as a chimney and show it in that colour in 3D and in
plan style. The plan overlay SHALL NOT draw chimneys and SHALL NOT change because of them. Chimney
pixels SHALL classify as neither wall, room nor paper in the plan-versus-3D comparison, so the
comparison skips them. Plan style SHALL give chimney material no special recolour.

#### Scenario: Chimney in 3D

- **WHEN** the viewer shows a model with a chimney in 3D or `?style=ifc`
- **THEN** the chimney appears in the chimney colour

#### Scenario: Chimney in plan style

- **WHEN** the viewer shows a model with a chimney in plan style
- **THEN** it appears as IFC geometry in the chimney colour, and the plan overlay is unchanged

#### Scenario: Chimney pixels are not compared

- **WHEN** the plan-versus-3D comparison sees the chimney colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

### Requirement: Chimney storey visibility and framing

A chimney SHALL be hidden and shown with its storey, like its other geometry, even when it reaches
other storeys. A drawn chimney SHALL count towards the storey's framed height and towards its
lowest point. One outside the walls, slabs and rooms SHALL widen the shown bounds for 3D views and
walk entry. In Diff mode each chimney SHALL carry its own added, changed or removed status. The
storey section plane SHALL clear a chimney on the topmost storey, so its cap and pots are not cut
off at the roof; on a storey with another above it, the plane SHALL stop at that storey's top as
for any storey-spanning element.

#### Scenario: Hiding the storey

- **WHEN** a storey with a chimney is hidden with `?storeys=` or the selector
- **THEN** the chimney is hidden with it

#### Scenario: Showing the storey

- **WHEN** that storey is shown again
- **THEN** the chimney appears again

#### Scenario: Chimney taller than the storey

- **WHEN** a chimney's top is above its storey's walls
- **THEN** the framed view of that storey includes the top

#### Scenario: A stack above the top storey's walls

- **WHEN** the topmost storey is shown and its chimney rises above its walls and roof
- **THEN** the section plane clears the stack's top, so its cap and pots are drawn in full

#### Scenario: Chimney below the storey floor

- **WHEN** a chimney's bottom is below its storey's floor
- **THEN** the framed view of that storey includes the bottom

#### Scenario: Outlying chimney

- **WHEN** a chimney stands outside the walls, slabs and rooms
- **THEN** the 3D views and walk entry include it in the framed bounds

#### Scenario: Added chimney in Diff

- **WHEN** a revision adds a chimney and Diff mode is on
- **THEN** the changes panel lists the chimney as added, and it is drawn in the added colour

#### Scenario: Removed chimney in Diff

- **WHEN** a revision removes a chimney and Diff mode is on
- **THEN** the chimney is drawn as a removed ghost from the base model

### Requirement: Revisions are drawn as a stack of layers

The viewer SHALL draw the checked revisions as a stack applied in the order they were checked, each
as a patch (see _A revision's diff is a patch_) on Existing. Each element SHALL be drawn once, from the
last applied revision that adds or changes it, from Existing when no applied revision lists it, and
not at all when an applied revision removes it. A wall or roof SHALL be drawn from the
last applied revision that changes any opening in it (see _A patch names the hosts of changed
openings_). An element whose merged geometry no single applied revision has is drawn as _Merged elements
are drawn_ says. With one top-level revision checked, the picture SHALL be that revision's own, and with none, Existing's.

#### Scenario: Two revisions that do not overlap

- **WHEN** `rear-extension` adds a rear room, `porch` adds a porch, and both are checked
- **THEN** Existing, the rear room and the porch are all drawn, each once

#### Scenario: Later revision wins

- **WHEN** `a` and `b` both change the `end` of `wall-north`, differently, and `a` was checked first
- **THEN** `wall-north` is drawn as `b` has it, and `a`'s version is not drawn

#### Scenario: Removed in the stack

- **WHEN** a checked revision removes `wall-rear-kitchen`
- **THEN** that wall is not drawn

#### Scenario: Removed, then changed

- **WHEN** `a` removes `wall-rear-kitchen`, `b` changes it, and `b` was checked after `a`
- **THEN** the wall is not drawn, and the clash is shown as _Clashes in the stack are shown_ says

#### Scenario: Door added to an unchanged wall

- **WHEN** a checked revision adds `door-rear` to `wall-rear`, whose own value it does not change
- **THEN** `wall-rear` is drawn from that revision, with the door's cut-out, and not from Existing

#### Scenario: One revision checked

- **WHEN** only `rear-extension` is checked
- **THEN** the picture matches `rear-extension` shown alone

#### Scenario: Snapshot of one revision

- **WHEN** a 3D snapshot is taken of `?model=elmstead@rear-extension`
- **THEN** the picture is the same as before revisions could be stacked

#### Scenario: Camera stays put

- **WHEN** a revision is checked or unchecked
- **THEN** the camera, projection and framing are exactly as they were, and no frame shows a partly applied stack

### Requirement: Derived items follow their owner

A stair's segments and a roof's planes SHALL be drawn from the same revision as their stair or roof. The
ground surface and the horizon field, which belong to no element, SHALL be drawn from the last
applied revision, or from Existing at step 0.

#### Scenario: Changed stair

- **WHEN** a checked revision changes `stair-main`
- **THEN** its segments are drawn from that revision and Existing's segments are not

#### Scenario: Removed roof

- **WHEN** a checked revision removes `roof-main`
- **THEN** none of its planes is drawn

#### Scenario: Extension ground

- **WHEN** a checked revision enlarges the footprint
- **THEN** the ground is drawn with the revision's cut-out, not Existing's

### Requirement: Floor changes keep the layers

Showing or hiding storeys, and the furnishings and ground switches, SHALL change only which storeys'
items are drawn. An item a layer does not win SHALL stay hidden.

#### Scenario: Another floor

- **WHEN** `rear-extension` is applied and the user shows the first floor and then the ground floor again
- **THEN** each element is still drawn once, from the layer that wins it

### Requirement: Clashes in the stack are shown

When two applied revisions change the same field of an element differently, or one changes and the other
removes it, the viewer SHALL draw the later one's value (the removal, for a removal), mark both revisions'
rows in the tree as clashing, and say in the status line which ids and fields clash and that the later
revision wins. The marks SHALL go when the clash no longer holds.

#### Scenario: Clash marked

- **WHEN** `a` and `b` both change the `end` of `wall-north` differently and both are checked
- **THEN** both rows are marked, and the status line names `wall-north.end` and says `b` wins

#### Scenario: Clash cleared

- **WHEN** the user then unchecks `a`
- **THEN** no row is marked and the status line has no clash

#### Scenario: Revisions that agree

- **WHEN** `a` and `b` change `wall-north` to the same value
- **THEN** no row is marked

### Requirement: Revision stack in the URL

The viewer SHALL write the stack to `?revisions=`, as the revisions' names below the model, comma
separated, in the order they were checked, and SHALL remove the parameter when none is checked.
`?model=` SHALL name the model alone. Opening a URL SHALL restore the stack, in that order, with
the tree rows checked.

#### Scenario: Checking appends

- **WHEN** the user checks `rear-extension`, then `porch`
- **THEN** the URL has `model=elmstead` and `revisions=rear-extension,porch`

#### Scenario: Shared link

- **WHEN** the viewer is opened with `?model=elmstead&revisions=porch,rear-extension`
- **THEN** both rows are checked, `porch` is applied first, and `rear-extension` wins any clash

### Requirement: Old revision links and unbuilt names

`?model=<model>@<revision>` with no `?revisions=` SHALL open as that revision checked (for a nested
revision, its parents first), and the viewer SHALL write the new form back. A name in `?revisions=`
that is not built SHALL be left out together with every revision nested beneath it, and the status
line SHALL say so.

#### Scenario: Old link

- **WHEN** the viewer is opened with `?model=elmstead@rear-extension`
- **THEN** `rear-extension` is checked and drawn, and the URL becomes `model=elmstead&revisions=rear-extension`

#### Scenario: Old link to a nested revision

- **WHEN** the viewer is opened with `?model=elmstead@rear-extension@roof-terrace`
- **THEN** `rear-extension` then `rear-extension@roof-terrace` are checked

#### Scenario: Unbuilt name

- **WHEN** `?revisions=` names a revision that is not in `out/`, and another nested beneath it
- **THEN** both are left out and the status line says the first is not built

### Requirement: Nested revisions check their parents

Checking a nested revision SHALL also check each revision above it that is not checked, placing them
before it in the stack. Unchecking a revision SHALL uncheck every revision nested beneath it. A built
revision whose parent is not built SHALL be disabled.

#### Scenario: Check a nested revision

- **WHEN** nothing is checked and the user checks `roof-terrace` under `rear-extension`
- **THEN** `rear-extension` and `roof-terrace` are checked, in that order

#### Scenario: Uncheck a parent

- **WHEN** `rear-extension` and `roof-terrace` are checked and the user unchecks `rear-extension`
- **THEN** neither is checked

#### Scenario: Parent not built

- **WHEN** `out/` holds `elmstead@rear-extension@roof-terrace` but not `elmstead@rear-extension`
- **THEN** the `roof-terrace` row is disabled

### Requirement: Stepping through the stack

Arrow Right SHALL apply the next revision of the stack, in checked order, and Arrow Left SHALL lift
the last one applied. Step 0 SHALL draw Existing alone. Neither key SHALL wrap, and both SHALL do
nothing when no revision is checked. The keys SHALL be ignored where the storey shortcut is, and SHALL
leave a focused form control its own arrow keys.

#### Scenario: Step forward

- **WHEN** `porch` then `rear-extension` are checked, step is 0, and the user presses Arrow Right
- **THEN** `porch` is applied and Existing is drawn with it

#### Scenario: Step back

- **WHEN** both are applied and the user presses Arrow Left
- **THEN** `rear-extension` is lifted

#### Scenario: Last step

- **WHEN** both are applied and the user presses Arrow Right
- **THEN** nothing changes

#### Scenario: Nothing checked

- **WHEN** no revision is checked and the user presses Arrow Right
- **THEN** nothing changes

#### Scenario: Checked rows show what is applied

- **WHEN** `porch` and `rear-extension` are checked and only `porch` is applied
- **THEN** both rows are checked and `rear-extension`'s is marked as not applied

### Requirement: The step in the URL

The number of applied revisions SHALL be in the URL as `?step=`, omitted when every checked
revision is applied. Checking a revision SHALL apply it and everything before it. Unchecking a revision
SHALL lower the step by the number of removed revisions that were applied, the revision's nested
revisions included.

#### Scenario: Step written

- **WHEN** two revisions are checked and the user lifts one
- **THEN** the URL has `step=1`

#### Scenario: Shared link

- **WHEN** the viewer is opened with `?revisions=porch,rear-extension&step=1`
- **THEN** only `porch` is applied

#### Scenario: Unchecking a parent

- **WHEN** `a`, `a@b` and `c` are checked and all applied, and the user unchecks `a`
- **THEN** only `c` is checked, and the step is 1

### Requirement: The composed stack drives the drawing

The plan drawing, labels, Diff and the changes panel SHALL read the stack's
composed building (Existing with the applied revisions' diffs applied, see _A revision's diff is a
patch_), not any one revision's. The ground level SHALL be that of the last applied revision, or of
Existing at step 0.

#### Scenario: Plan follows the stack

- **WHEN** `rear-extension` is applied and adds a room
- **THEN** the plan overlay lists that room

#### Scenario: Last applied revision's ground

- **WHEN** the last applied revision has a different `groundLevel` from Existing
- **THEN** the grid lies at that revision's ground level

### Requirement: Diff on a stack

In Diff mode, with more than one revision applied as layers, the viewer SHALL colour the changes of every
applied revision, as _Diff colours_ says, each drawn by the layer that owns the element, and the changes
panel SHALL list them all, compared with Existing. A nested revision SHALL be compared with Existing too,
not with its parent, shown alone or not, so what its parents change is coloured with its own changes.
Removed-element ghosts are drawn from Existing, as a second copy of it.

#### Scenario: One revision

- **WHEN** Diff mode is on and only `rear-extension` is checked
- **THEN** the picture and the changes panel are what they were before stacking

#### Scenario: Two revisions

- **WHEN** Diff mode is on and `bedroom` and `bath` are applied, in that order, each changing a window
- **THEN** both windows are coloured as changed, and the panel lists both

#### Scenario: Earlier revision's change

- **WHEN** Diff mode is on and `kitchen` is applied under `living`
- **THEN** what `kitchen` adds or changes is coloured, though `living` is the revision drawn whole

#### Scenario: Nested revision alone

- **WHEN** Diff mode is on and only `rear-extension@roof-terrace` is applied, with its parent
- **THEN** what `rear-extension` and `roof-terrace` change are both coloured, against Existing

#### Scenario: Removed on a stack

- **WHEN** Diff mode is on, two revisions are applied and one removes `wall-rear-kitchen`
- **THEN** the panel lists the wall as removed and it is drawn whole as a see-through ghost, from a second copy of Existing

#### Scenario: Step 0

- **WHEN** Diff mode is on and step is 0
- **THEN** Existing is drawn without colours, as Diff does for Existing today

### Requirement: Context models in the viewer

The viewer SHALL load each context model's IFC beside the shown model and place it as its reference
says. It SHALL draw it as one pale grey material, opaque and lit, whatever the viewer style, with its
own ground left out. A context model whose IFC is not built SHALL be left out, and the status line
SHALL say which.

#### Scenario: Neighbour beside the house

- **WHEN** a model with a context model is opened
- **THEN** the context model is drawn pale grey at its placement, with no colours of its own

#### Scenario: Context not built

- **WHEN** the referenced model's IFC is not in `out/`
- **THEN** the shown model is drawn without it and the status line says the context model needs building

### Requirement: Context switch

The viewer SHALL provide a **Context** switch and `?context=0|1` that show or hide every context
model. The switch SHALL be on by default, including in snapshots, `?context=0` SHALL start it off, and
a model with no context SHALL show it disabled.

#### Scenario: Default

- **WHEN** a model with a context model is opened with no `context` parameter
- **THEN** the context model is drawn and the switch is on

#### Scenario: Context off

- **WHEN** the viewer is opened with `?context=0`
- **THEN** no context is drawn and the shown model is drawn exactly as on a model without context

### Requirement: Context belongs to no storey

A storey choice or the Roof notch SHALL NOT hide context, and the context model's own storeys SHALL
NOT appear in the storey selector. The storey section sweep SHALL clip context at the same height as
it clips the shown model.

#### Scenario: Ground floor shown alone

- **WHEN** only the ground floor is shown and its section plane rests at its resting height
- **THEN** context is drawn up to that height and cut away above it

### Requirement: Context takes no part in the measures

Framing, the view buttons, the compass, Diff and Transparency SHALL NOT include, highlight, ghost or
fade context.

#### Scenario: Diff of a revision

- **WHEN** Diff is on for a revision of a model with a context model
- **THEN** context is drawn as it is with Diff off

### Requirement: Context hover

With Ids on hover on, hovering a context model SHALL name it as "<name> (context)" and SHALL NOT name
the referenced model's own element ids. Hover SHALL pick the nearer of context and the shown model.

#### Scenario: Hovering the neighbour

- **WHEN** the pointer is over a context model named "Neighbour"
- **THEN** the hover reads "Neighbour (context)"

#### Scenario: Building in front of context

- **WHEN** the pointer is over the shown model's wall, with context behind it
- **THEN** the hover names the wall

### Requirement: Context casts shadows

With the sun on, context SHALL cast onto the shown model and the ground, and SHALL receive shadows
too, from the shown model and from itself. The sun's shadow camera SHALL cover context as well as the
shown building. Context hidden by the switch SHALL NOT cast, and context cut by the section sweep SHALL still
cast.

#### Scenario: Neighbour shades the garden

- **WHEN** the sun is low behind a context model
- **THEN** the garden and the shown model beside it are shaded by its silhouette

#### Scenario: Context off

- **WHEN** the switch is off and the sun is on
- **THEN** context casts no shadow

### Requirement: Tools follow the stack

Hover identification, the measure tool, storey motion and the sun's shadow casters SHALL use every
applied layer, so each agrees with what is drawn. The constraint labels SHALL be those of the last
applied revision, or of Existing at step 0.

#### Scenario: Hover on a layered element

- **WHEN** `rear-extension` is applied and the pointer is over its added room's wall
- **THEN** the hover label names that wall

#### Scenario: Measure across layers

- **WHEN** two revisions are applied and the user measures from an element of one to an element of the other
- **THEN** the distance is between those elements as drawn

#### Scenario: Constraints of the last revision

- **WHEN** two revisions are applied and the last has no constraints of its own
- **THEN** no constraint labels are drawn

#### Scenario: Sun on a stack

- **WHEN** the sun is on and an applied revision adds a wall
- **THEN** the wall casts a shadow

### Requirement: A stack needs Existing built

When Existing is not built the viewer SHALL show one revision whole, as it did before stacking: the
revision rows act as radio buttons, nothing is stepped, and the status line says to build the base.

#### Scenario: Only revisions built

- **WHEN** `out/` holds `elmstead@a` and `elmstead@b` but no `elmstead.ifc`, and `a` is shown
- **THEN** checking `b` shows `b` alone and unchecks `a`, and the status line says to build `elmstead`

### Requirement: The viewer recognises wall materials

The viewer SHALL recognise a surface of the stone, brick or timber colour as a material of that
kind, not as a wall or a material of no kind. The sun SHALL let a material wall cast and receive
as any wall does.

#### Scenario: A material colour is recognised

- **WHEN** a model with stone and timber walls is loaded
- **THEN** the viewer treats their surfaces as `stone` and `timber` kinds, and their shadows are the same as any wall's

### Requirement: The ifc style draws wall materials as patterns

In the `ifc` style, a material wall SHALL carry a procedural pattern fixed in world space: stone an
irregular rubble of large blocks with wandering joints and varied block tones; brick regular straight
courses; timber vertical pales with vertical grain only, so the boards read upright on every face.
The pattern SHALL stay with the wall as the camera moves. Other styles SHALL NOT draw these patterns.

#### Scenario: Stone reads as rubble

- **WHEN** a stone wall is viewed with `style=ifc`
- **THEN** its faces show irregular coursing with joints that wander, blocks of varied tone, and mortar lines darker than the blocks

#### Scenario: Timber reads as upright boards

- **WHEN** a timber wall is viewed with `style=ifc`
- **THEN** its faces show vertical board gaps and vertical grain, with no horizontal or diagonal component

#### Scenario: The pattern is fixed in the world

- **WHEN** the camera orbits a material wall
- **THEN** the pattern stays on the same points of the wall, not sliding with the view

### Requirement: The Drawing styles fill wall materials

In the Drawing styles a material wall SHALL be filled in its own tint (Wash) or grey step (Shade)
with a matching texture: rubble for stone, courses for brick, vertical pales for timber. A material
wall SHALL count as a cut solid for poché, as a wall does. The timber texture SHALL run upright on
upright faces.

#### Scenario: Wash tints and hatches stone

- **WHEN** a stone wall is viewed with `style=drawing-wash`
- **THEN** its faces carry the stone tint with an irregular rubble texture

#### Scenario: Shade steps and hatches timber

- **WHEN** a timber wall is viewed with `style=drawing-shade`
- **THEN** its faces carry the timber grey step with upright pale lines

#### Scenario: A section cuts a material wall solid

- **WHEN** a section plane opens a material wall in a Drawing style
- **THEN** the cut is drawn in the style's poché ink, as a wall's cut is

### Requirement: A covering on a material wall keeps its host's base

In the Drawing styles a covering's fill SHALL be pushed from the tint of the material its host walls
name, when every wall carrying that covering colour names the same material; otherwise from the
generic wall tint. One material serves every covering of a colour, so hosts that disagree keep the
generic base.

#### Scenario: Hosts sharing a material

- **WHEN** every wall carrying a green covering names `stone`
- **THEN** the covered face's fill is pushed from the stone tint in both Drawing styles

#### Scenario: Hosts that disagree

- **WHEN** one wall carrying a green covering names `stone` and another names no material
- **THEN** the covering's fill is pushed from the generic wall tint, as before

#### Scenario: Unmarked hosts are unchanged

- **WHEN** no wall carrying a covering names a material
- **THEN** the covering's fill is exactly as before

### Requirement: Blueprint steps the materials by lightness

In the `blueprint` style a material wall SHALL be filled in a flat blue step of its own, a colour no
other class's fill uses, told apart by lightness as every class is, with no material pattern.

#### Scenario: Materials are blue steps

- **WHEN** stone, brick and timber walls are viewed with `style=blueprint`
- **THEN** each is a flat blue distinct from every other class's fill, with no pattern

### Requirement: Canopy presentation

The viewer SHALL recognise a canopy's colour as a canopy and show it in that colour in 3D and in
plan style. The plan overlay SHALL NOT draw canopies and SHALL NOT change because of them. Canopy
pixels SHALL classify as neither wall, room nor paper in the plan-versus-3D comparison, so the
comparison skips them. Plan style SHALL give canopy material no special recolour. A canopy SHALL
NOT be treated as a roof part: roof selection SHALL neither draw nor hide it.

#### Scenario: Canopy in 3D

- **WHEN** the viewer shows a model with a canopy in 3D or `?style=ifc`
- **THEN** the canopy appears in the canopy colour

#### Scenario: Canopy in plan style

- **WHEN** the viewer shows a model with a canopy in plan style
- **THEN** it appears as IFC geometry in the canopy colour, and the plan overlay is unchanged

#### Scenario: Canopy pixels are not compared

- **WHEN** the plan-versus-3D comparison sees the canopy colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

#### Scenario: Canopy is not a roof

- **WHEN** the viewer's roof selection draws or hides its storey's roofs
- **THEN** the canopy is unaffected

### Requirement: Canopy storey visibility and framing

A canopy SHALL be hidden and shown with its storey, like its other geometry. A drawn canopy SHALL
count towards the storey's framed height and towards its lowest point (a corbel's underside). One
outside the walls, slabs and rooms SHALL widen the shown bounds for 3D views and walk entry. In
Diff mode each canopy SHALL carry its own added, changed or removed status.

#### Scenario: Hiding the storey

- **WHEN** a storey with a canopy is hidden with `?storeys=` or the selector
- **THEN** the canopy is hidden with it

#### Scenario: Showing the storey

- **WHEN** that storey is shown again
- **THEN** the canopy appears again

#### Scenario: Canopy above the storey's walls

- **WHEN** a canopy's board top is above its storey's walls
- **THEN** the framed view of that storey includes the top

#### Scenario: Corbels below the board

- **WHEN** a canopy carries corbels
- **THEN** the framed view of that storey includes their underside

#### Scenario: Outlying canopy

- **WHEN** a canopy projects beyond the walls, slabs and rooms
- **THEN** the 3D views and walk entry include it in the framed bounds

#### Scenario: Added canopy in Diff

- **WHEN** a revision adds a canopy and Diff mode is on
- **THEN** the changes panel lists the canopy as added, and it is drawn in the added colour

#### Scenario: Removed canopy in Diff

- **WHEN** a revision removes a canopy and Diff mode is on
- **THEN** the canopy is drawn as a removed ghost from the base model

### Requirement: Surround presentation

The viewer SHALL recognise a surround's colour as a surround and show it in that colour in 3D and
in plan style. The plan overlay SHALL NOT draw surrounds and SHALL NOT change because of them.
Surround pixels SHALL classify as neither wall, room nor paper in the plan-versus-3D comparison, so
the comparison skips them. Plan style SHALL give surround material no special recolour. A surround
SHALL NOT be treated as a roof part: roof selection SHALL neither draw nor hide it.

#### Scenario: Surround in 3D

- **WHEN** the viewer shows a model with a surround in 3D or `?style=ifc`
- **THEN** the surround appears in the surround colour

#### Scenario: Surround in plan style

- **WHEN** the viewer shows a model with a surround in plan style
- **THEN** it appears as IFC geometry in the surround colour, and the plan overlay is unchanged

#### Scenario: Surround pixels are not compared

- **WHEN** the plan-versus-3D comparison sees the surround colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

#### Scenario: Surround is not a roof

- **WHEN** the viewer's roof selection draws or hides its storey's roofs
- **THEN** the surround is unaffected

### Requirement: Surround storey visibility and framing

A surround SHALL be hidden and shown with its storey, like its other geometry. A drawn surround
SHALL count towards the storey's framed height and towards its lowest point. One outside the walls,
slabs and rooms SHALL widen the shown bounds for 3D views and walk entry. In Diff mode each surround
SHALL carry its own added, changed or removed status.

#### Scenario: Hiding the storey

- **WHEN** a storey with a surround is hidden with `?storeys=` or the selector
- **THEN** the surround is hidden with it

#### Scenario: Showing the storey

- **WHEN** that storey is shown again
- **THEN** the surround appears again

#### Scenario: Surround above the storey's walls

- **WHEN** a surround's head top is above its storey's walls
- **THEN** the framed view of that storey includes the top

#### Scenario: Outlying surround

- **WHEN** a surround's band stands beyond the walls, slabs and rooms
- **THEN** the 3D views and walk entry include it in the framed bounds

#### Scenario: Added surround in Diff

- **WHEN** a revision adds a surround and Diff mode is on
- **THEN** the changes panel lists the surround as added, and it is drawn in the added colour

#### Scenario: Removed surround in Diff

- **WHEN** a revision removes a surround and Diff mode is on
- **THEN** the surround is drawn as a removed ghost from the base model

### Requirement: Merged elements are drawn

When applied revisions change different fields of one element, or one changes a wall or roof and another
changes an element cut from it or part of its body, or one moves a host and another changes an element on
it, the viewer SHALL draw the element with the merged geometry, from an IFC that the dev and preview server composes for the stack, and every other element
from the last applied revision that redraws it, as now. Where the server cannot compose it, the viewer SHALL
draw the element from the later revision, and the status line SHALL say that the merged geometry is not
available.

#### Scenario: Two ends of one wall

- **WHEN** `garage-simple` and `dining-extension` are both applied and each changes one end of `wall-garden-boundary`
- **THEN** the wall is drawn from the dining extension's start to the garage's end, and no clash is marked

#### Scenario: No composed IFC

- **WHEN** the composed IFC is not available
- **THEN** the later revision draws the wall whole, and the status line says the merged geometry is not available

### Requirement: View changes redo only what they affect

A view change (Diff, a changes-panel category, Transparency, Furniture, Ground or Context)
SHALL redo only the work that depends on it, and SHALL draw the same picture, pixel for pixel, as a fresh
load of the URL it leaves. Turning a switch off and back on SHALL link no shader program and fetch no file
that turning it on the first time did not. A rebuild of a shown model SHALL still refresh everything that
depends on it, its constraints and its Diff included.

#### Scenario: Switch and back

- **WHEN** the user turns Diff, Transparency or Furniture on and then off on a revision
- **THEN** each picture matches a fresh load of the URL the viewer then shows

#### Scenario: Context and back

- **WHEN** the user turns Context off and then on on a model with a context model
- **THEN** each picture matches a fresh load of the URL the viewer then shows

#### Scenario: Transparency leaves the plan drawing

- **WHEN** the user turns Transparency on in the plan style
- **THEN** the plan drawing, the constraints and the diff are not rebuilt or refetched, and the drawing is faded

#### Scenario: No program relinked

- **WHEN** the user turns Diff on, off and on again
- **THEN** the second time links no shader program

#### Scenario: A rebuild refreshes the constraints

- **WHEN** a shown model's constraints change and it is rebuilt
- **THEN** the constraint labels show the new constraints, though a toggle before the rebuild fetched none

### Requirement: Each fading model's lines follow its own fade

In the Drawing styles and `blueprint`, the lines of a fading context model SHALL fade along that model's own fade line, for up to
four different fade lines in one shown model. Models whose fades are equal share one. A fifth different line SHALL share the fourth's.

#### Scenario: Two fades

- **WHEN** a model has two context references whose fades run along different lines
- **THEN** each one's outline and edge lines fade out where its own fill does, and none is left at its far end

#### Scenario: One fade

- **WHEN** every fading reference has the same fade line
- **THEN** the picture is as it was before several lines were supported
