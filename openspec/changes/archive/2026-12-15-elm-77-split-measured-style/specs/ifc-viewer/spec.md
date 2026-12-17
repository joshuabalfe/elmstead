# Spec Delta

## ADDED Requirements

### Requirement: Two drawing styles

The viewer SHALL have two drawing styles, Drawing - Wash (`drawing-wash`) and Drawing - Shade
(`drawing-shade`), in place of the single `measured` style, six styles in all. Both SHALL draw the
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
- **THEN** a title block, which says whether the view is orthographic, and the north arrow are drawn
  over the picture; no such furniture is drawn in the other styles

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

## MODIFIED Requirements

### Requirement: Effect styles stay responsive

A style that draws through an effect (`blueprint`, `sketch`, `drawing-wash`, `drawing-shade`) SHALL be able to draw its effect, while the
camera is moving, at a pixel ratio no higher than the one the URL gives (`?moving=<ratio>`), and SHALL
return to the display's pixel ratio once the camera has been still for 150 ms. With no `moving` the limit
is 2, the most the display's ratio can be, so nothing is reduced. Labels, dimensions and measure markers
SHALL be drawn at the display's pixel ratio throughout. `plan` and `ifc`, and snapshots, SHALL be
unaffected. A snapshot SHALL always be drawn at the full pixel ratio.

#### Scenario: Moving the camera

- **WHEN** the viewer is opened with `?moving=1` and the camera moves in an effect style (`blueprint`, `sketch`, `drawing-wash` or `drawing-shade`) on a display at a pixel ratio of 1.5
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

- **WHEN** the camera stops after moving in an effect style (`blueprint`, `sketch`, `drawing-wash` or `drawing-shade`)
- **THEN** a frame is drawn at the display's pixel ratio without any other change or input

### Requirement: Viewer styles

The viewer SHALL have six styles, identified by `plan`, `ifc`, `blueprint`, `sketch`, `drawing-wash` and `drawing-shade`. `plan` SHALL be the default in the interactive viewer and `ifc` the default in
snapshots (`?snapshot=1`). `?style=<id>` SHALL choose the style at startup in either mode, and a
`style` value that is none of the six SHALL be ignored, giving the default, except that `?style=measured`, the old id of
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

- **WHEN** the viewer is opened with `?style=blueprint`, `?style=sketch`, `?style=drawing-wash` or `?style=drawing-shade`, with or without `snapshot=1`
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

- **WHEN** a model is shown in `sketch` style, which draws no grid
- **THEN** the picture does not depend on where the grid plane lies, so moving it to the ground level changes no pixel of it

### Requirement: Style selector

The viewer SHALL provide a **Style** selector listing the six styles by name, showing the current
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
- **THEN** the **Style** selector lists `plan`, `ifc`, `blueprint`, `sketch`, `drawing-wash` and `drawing-shade` and shows the current style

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

- **WHEN** the user chooses **Sketch**
- **THEN** the URL says `style=sketch`, and reloading that URL opens in sketch style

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

### Requirement: Grids lie at the ground level

The grid of the `ifc` and `plan` styles (the viewer's grey grid) and the blueprint's drafting grid
SHALL lie at the model's ground level: `building.groundLevel` (mm on the datum of storey `elevation`), or the datum, 0,
when the model omits it, which is the level of the top face of the IFC's ground. They SHALL NOT lie at
the lowest point of the model or of what is shown, and SHALL NOT move when storeys are shown or hidden,
when the Ground switch changes, when Transparency or Diff changes, or when the style is switched; both
SHALL use the same height. Choosing another model or revision SHALL move them to its ground level. The
`plan` style SHALL draw the same grid as `ifc`, at the same height and with the same behaviour. The
`sketch` and the Drawing styles draw no grid. The viewer's grid SHALL read as lines on the ground: with the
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

### Requirement: Sun and shadows

With the sun on, the viewer SHALL light the building from the sun's direction and draw cast
shadows: the building and the ground SHALL receive them and the building SHALL cast them. Lit and
unlit ground SHALL be measurably distinct. The light SHALL warm and dim toward the ends of the arc.
The sun SHALL also bring a shadowless bounce fill, a cool sky above and a warm ground below, so a
surface the sun's shadow covers stays readable instead of falling to ambient alone. Each style
SHALL draw the sun in its own look: `ifc` with full lighting, `plan` and `blueprint`
with their flat fills, the Drawing styles with their tints lit by the sun, and `sketch` with its washes
over a real ground shadow. Where the ground is cut away over a sunken area, the ground's drawn
shadow SHALL stop at the cut edge in every style that draws one, and in the styles that light their
surfaces (`ifc`, `plan`, the Drawing styles, `sketch`) the surfaces of the excavation SHALL take the sun's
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

- **WHEN** the user switches between `ifc`, `plan`, `blueprint`, `sketch`, `drawing-wash` and `drawing-shade` with the sun on
- **THEN** each style draws its own look lit by the sun and a ground shadow where the building
  blocks it; the bounce fill reaches every style, but lifts only the styles that keep their
  lighting (`ifc`, `plan`, the Drawing styles, `sketch`), so `blueprint`'s flat fills stay unchanged

#### Scenario: Ground cut over a sunken area

- **WHEN** the ground is cut away over a sunken slab and the sun's shadow falls across it
- **THEN** the ground's drawn shadow ends at the cut edge; in `ifc`, `plan`, the Drawing styles and
  `sketch` the sunken floor and walls are shadowed by the sun itself, and `blueprint`'s flat fills
  stay unchanged

#### Scenario: Turning the sun off

- **WHEN** the user turns the Sun switch off in any style
- **THEN** the picture returns exactly to that style's no-sun picture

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

## RENAMED Requirements

- FROM: `### Requirement: Measured style`
- TO: `### Requirement: Drawing - Wash style`
- FROM: `### Requirement: Overshoots in measured`
- TO: `### Requirement: Overshoots in the Drawing styles`
- FROM: `### Requirement: Transparency in measured`
- TO: `### Requirement: Transparency in the Drawing styles`
