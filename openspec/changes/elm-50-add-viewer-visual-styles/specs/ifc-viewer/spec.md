# Spec Delta

## ADDED Requirements

### Requirement: Viewer styles

The viewer SHALL have five styles, identified by `plan`, `ifc`, `blueprint`, `sketch` and
`tiltshift`. `plan` SHALL be the default in the interactive viewer and `ifc` the default in
snapshots (`?snapshot=1`). `?style=<id>` SHALL choose the style at startup in either mode, and a
`style` value that is none of the five SHALL be ignored, giving the default. The `plan` and `ifc`
styles SHALL look as they do without this requirement.

#### Scenario: Interactive default

- **WHEN** the viewer is opened with no `style` parameter and not as a snapshot
- **THEN** it is in `plan` style

#### Scenario: Snapshot default

- **WHEN** the viewer is opened with `?snapshot=1` and no `style` parameter
- **THEN** it is in `ifc` style

#### Scenario: A style is forced

- **WHEN** the viewer is opened with `?style=blueprint`, `?style=sketch` or `?style=tiltshift`, with or without `snapshot=1`
- **THEN** the viewer is in that style

#### Scenario: Unknown style

- **WHEN** the viewer is opened with `?style=watercolour`
- **THEN** the viewer is in the default style for its mode, as if `style` were omitted

#### Scenario: Rendered snapshots are unchanged

- **WHEN** `render` takes the 3D snapshots of a model
- **THEN** they are taken in `ifc` style, and are identical to those taken before the other styles existed

### Requirement: Style selector

The viewer SHALL provide a **Style** selector listing the five styles by name, each with a one-line
description, showing the current style. Choosing a style SHALL change the viewer to it at once
without reloading the model, and SHALL NOT change the camera, the shown storeys, the shown revision,
Diff, Transparency, the ground or any switch. The URL SHALL follow the choice: `style=<id>` SHALL be
set while a style other than the mode's default is chosen and removed when the default is chosen.
The selector SHALL be disabled until a model is shown, and SHALL NOT be drawn in snapshots, where
the UI is hidden.

#### Scenario: Selector present

- **WHEN** the viewer shows its controls
- **THEN** the **Style** selector lists `plan`, `ifc`, `blueprint`, `sketch` and `tiltshift` and shows the current style

#### Scenario: Switching at runtime

- **WHEN** the user chooses **Blueprint** with a model, a revision, a camera pose and a storey choice in place
- **THEN** the building is drawn in the blueprint style and the model is not reloaded, and the camera pose, shown storeys, revision and Diff are as they were

#### Scenario: Switching back restores the look

- **WHEN** the user chooses `ifc`, then `plan`
- **THEN** the picture is identical to the plan picture before the first choice

#### Scenario: The URL follows

- **WHEN** the user chooses **Sketch**
- **THEN** the URL says `style=sketch`, and reloading that URL opens in sketch style

#### Scenario: Choosing the current style

- **WHEN** the user chooses the style already in use
- **THEN** nothing changes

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

The `blueprint` style SHALL draw the model as a blueprint: a blue paper background with a faint
drawing grid, the building's outlines and edges in white line-work, and the building's surfaces in
tones of blue near the paper, unlit.

#### Scenario: Blueprint picture

- **WHEN** a model is shown in `blueprint` style
- **THEN** the background is blue paper and the walls, floors and edges are drawn as white lines over blue

#### Scenario: Deterministic

- **WHEN** the same view is drawn twice in `blueprint` style
- **THEN** the two pictures are identical

### Requirement: Sketch style

The `sketch` style SHALL draw the model as a hand drawing: ink outlines whose lines wobble, a paper
colour with grain, and hatching in place of smooth shading, so a surface turned from the light is
hatched more densely. The wobble, grain and hatching SHALL depend only on position, never on time.

#### Scenario: Sketch picture

- **WHEN** a model is shown in `sketch` style
- **THEN** its edges are drawn as wobbling ink lines on grained paper, and shaded surfaces are hatched

#### Scenario: Deterministic

- **WHEN** the same view is drawn twice in `sketch` style
- **THEN** the two pictures are identical, and the lines do not move between frames

### Requirement: Tilt-shift style

The `tiltshift` style SHALL draw the model as a miniature: a band across the middle of the picture
sharp, the top and bottom blurred more the farther they are from it, and the colour more saturated
than in `ifc` style.

#### Scenario: Tilt-shift picture

- **WHEN** a model is shown in `tiltshift` style
- **THEN** the middle of the picture is sharp, its top and bottom edges are blurred, and the colours are more saturated than in `ifc` style

#### Scenario: Deterministic

- **WHEN** the same view is drawn twice in `tiltshift` style
- **THEN** the two pictures are identical

### Requirement: Overlays stay crisp in every style

Room labels, furnishing labels, dimensions, the compass, constraint labels and lines, measure
markers and every other overlay SHALL be drawn after a style's effect, over it, in front of the
building, and SHALL NOT be blurred, tinted, hatched or otherwise changed by it.

#### Scenario: Labels in a blurred style

- **WHEN** room labels are on and the viewer is in `tiltshift` style
- **THEN** the labels are as sharp and as coloured as in `ifc` style, including in the blurred bands

#### Scenario: Measurement in another style

- **WHEN** a measurement is shown in `sketch` style
- **THEN** its markers, line and readout are drawn plainly over the picture

### Requirement: Effects follow the viewport

A style's effect SHALL fill the viewport at the display's pixel ratio, SHALL follow a resize of the
viewer, and SHALL release its resources when the style is left or the viewer is closed. A style with
no effect SHALL draw exactly as it did before effects existed.

#### Scenario: Resize

- **WHEN** the viewer's window is resized while `blueprint` style is on
- **THEN** the picture fills the new size, with no stretching or stale margin

#### Scenario: Leaving an effect style

- **WHEN** the user chooses `plan` after `sketch`
- **THEN** the picture is identical to one that had never used `sketch`

## MODIFIED Requirements

### Requirement: Plan style

Interactively, the viewer SHALL use a plan style by default:

- each shown storey's room fills and door swings as its floor, at its own level, hiding the storeys below;
- wall tops, the wall's own sill faces and every face of an external sill board in the plan's
  charcoal, unlit;
- the plan's wall pieces, door gaps and window symbols 5 mm above the flat wall tops;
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

### Requirement: Ground in the viewer

In every viewer style the viewer SHALL draw the IFC's ground element: a slab at
the building's ground level, 5 m wider than the building on every side, with a hole where the
building stands, so a storey below the ground is not covered. The level SHALL be the model's
`groundLevel`, 0 when omitted. The ground SHALL be in its own colour and very faintly transparent (10%), and its top face SHALL be drawn in plan style too, where the tops of floor slabs are not.

#### Scenario: Building with a street level

- **WHEN** a model sets `groundLevel` to its street level and is shown
- **THEN** the ground is drawn at the street level and extends 5 m beyond the building's plan extent on every side

#### Scenario: A storey below the ground shows

- **WHEN** a model's basement lies below the ground level and is shown
- **THEN** the ground does not cover the basement's footprint, so its walls and rooms can be seen

#### Scenario: Default ground level

- **WHEN** a model omits `groundLevel` and is shown
- **THEN** the ground is at 0 mm, the ground floor's level

#### Scenario: Default style

- **WHEN** the viewer is opened with no `style` parameter and not as a snapshot
- **THEN** the viewer is in plan style and the ground is drawn

#### Scenario: Ground in another style

- **WHEN** the viewer is opened with `?style=blueprint`
- **THEN** the ground is drawn, in the blueprint's look

### Requirement: Ground fades at its edge

The viewer SHALL fade the ground out towards its outer edge, in every style, so it has no hard border.
The ground SHALL be solid beside the building and SHALL reach full transparency at the outer edge of
its margin. The fade SHALL be drawn by the viewer only: the IFC's ground element is unchanged.

#### Scenario: Edge of the ground

- **WHEN** the ground is shown from above
- **THEN** it is solid near the building and gets steadily more transparent outwards, with no hard edge

#### Scenario: Other viewers

- **WHEN** the IFC is opened in another viewer
- **THEN** the ground is the same very faintly transparent slab as before, with a hard edge
