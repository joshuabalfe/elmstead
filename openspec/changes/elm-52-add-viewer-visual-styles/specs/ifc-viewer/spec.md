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

The viewer SHALL provide a **Style** selector listing the five styles by name, showing the current
style. Choosing a style SHALL change the viewer to it at once
without reloading the model, and SHALL NOT change the camera, the shown storeys, the shown revision,
Diff, Transparency, or the value of any switch. The URL SHALL follow the choice: `style=<id>` SHALL be
set while a style other than the mode's default is chosen and removed when the default is chosen.
The selector SHALL have a visible **Style** label and show the current style's description beneath
it. It SHALL show a choice at once, even while an earlier choice is still being applied, and when
several choices are made in quick succession only the last SHALL be drawn. A choice made with the
pointer, or by script, SHALL leave the selector without keyboard focus, so the viewer's keyboard
shortcuts work. The selector SHALL NOT be drawn in snapshots, where the UI is hidden.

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
plane, and on an upright plane behind the building in an elevation, and with no pale halo around
the building. The building's surfaces SHALL be flat and unlit, each element class (walls, slabs,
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
- **THEN** a drafting grid is drawn behind the building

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

### Requirement: Sketch style

The `sketch` style SHALL draw the model as a pen-and-wash drawing on warm, grained paper with no
grid: flat, desaturated washes in a few tones, ink outlines that waver, and hatching in the shade
in place of smooth shading, so a lit wall is washed and a wall in shade is hatched. The ink SHALL
be a clean drawing: no speckle of ink in a wall in shade or on a roof. A roof SHALL be a muted tile
colour and a floor pale. The ground SHALL be a pale wash on the paper. A surface
faded nearly away, as a hidden storey is, SHALL leave no ink, while a surface that Transparency or
glazing fades SHALL be inked as a lighter ghost. The wobble, grain and hatching SHALL depend only on position, never on time, and line weights SHALL be
in CSS pixels, so a 2x display draws the same weight of ink per CSS pixel.

#### Scenario: Sketch picture

- **WHEN** a model is shown in `sketch` style
- **THEN** the background is warm grained paper with no grid, the edges are ink lines that are not straight, and most of the building is washes

#### Scenario: Hatched shade

- **WHEN** a model is shown in `sketch` style
- **THEN** a wall in shade is hatched and a lit wall is washed

#### Scenario: Transparency in sketch

- **WHEN** Transparency is on in `sketch` style
- **THEN** the picture differs from the solid one and still has its ink

#### Scenario: A hidden storey leaves no ink

- **WHEN** a surface's material is faded to an opacity below 0.1 in `sketch` style, as a hidden storey's is
- **THEN** it is left out of the ink, while a surface faded only as far as Transparency fades it is kept, as a ghost

#### Scenario: Diff in sketch

- **WHEN** Diff is on in `sketch` style
- **THEN** added elements are green and changed elements are yellow, and with Diff off neither colour is drawn

#### Scenario: Deterministic

- **WHEN** the same view is drawn twice in `sketch` style
- **THEN** the two pictures are identical, and the lines do not move between frames

### Requirement: Tilt-shift style

The `tiltshift` style SHALL draw the model as a miniature: a horizontal band across the picture
sharp, the top and bottom blurred more the farther they are from it, in every view, and the colour
more saturated than in `ifc` style. The ground SHALL be drawn as a green lawn ending in a clean
edge with a darker rim, like the base of a diorama, on a pale page with no grid. In Transparency
the lawn SHALL stay green and the lawn, the shells and the page SHALL stay apart in brightness.

#### Scenario: Tilt-shift picture

- **WHEN** a model is shown in `tiltshift` style
- **THEN** the band keeps its edges, the picture above and below it has far fewer, the colours are more saturated than in `ifc` style, and the ground is a green lawn on a pale page

#### Scenario: Edge of the lawn

- **WHEN** the lawn is shown from above in `tiltshift` style
- **THEN** it ends in a clean edge with a darker rim, and the page beyond it is pale

#### Scenario: Transparency in tilt-shift

- **WHEN** Transparency is on in `tiltshift` style
- **THEN** the lawn is still green and the brightest and darkest parts of the picture are well apart, with no milky haze

#### Scenario: Diff in tilt-shift

- **WHEN** Diff is on in `tiltshift` style
- **THEN** the changed element is yellow and the added element is a green ghost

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

#### Scenario: Labels in blueprint

- **WHEN** room labels are on and the viewer is in `blueprint` style
- **THEN** the labels are drawn in the plan's label ink, not tinted blue and not in the line-work colours

#### Scenario: Constraints in an effect style

- **WHEN** constraint labels and spans are on in `blueprint`, `sketch` or `tiltshift` style
- **THEN** they are drawn as they are in `ifc` style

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

### Requirement: Ground switch

The viewer SHALL provide a **Ground** switch and `?ground=0|1` that hide or show the ground. The
switch SHALL be on by default, including in snapshots, and `?ground=0` SHALL start it off. In
`blueprint` style, which draws no ground, the switch is disabled and shown off (see _Ground switch
with blueprint_). The tests that compare pictures SHALL open the viewer with `?ground=0`.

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

In every viewer style except `blueprint` the viewer SHALL draw the IFC's ground element: a slab at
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

- **WHEN** the viewer is opened with `?style=sketch` or `?style=tiltshift`
- **THEN** the ground is drawn, in that style's look

#### Scenario: Ground in blueprint

- **WHEN** the viewer is opened with `?style=blueprint`
- **THEN** the ground is not drawn, because the blueprint's drafting grid stands in for it, and the Ground switch is disabled and shown off, with a note that says so

### Requirement: Ground fades at its edge

The viewer SHALL fade the ground out towards its outer edge, in every style that draws the ground, so it has no hard border.
The ground SHALL be solid beside the building and SHALL reach full transparency at the outer edge of
its margin. The fade SHALL be drawn by the viewer only: the IFC's ground element is unchanged.

#### Scenario: Edge of the ground

- **WHEN** the ground is shown from above
- **THEN** it is solid near the building and gets steadily more transparent outwards, with no hard edge

#### Scenario: Other viewers

- **WHEN** the IFC is opened in another viewer
- **THEN** the ground is the same very faintly transparent slab as before, with a hard edge
