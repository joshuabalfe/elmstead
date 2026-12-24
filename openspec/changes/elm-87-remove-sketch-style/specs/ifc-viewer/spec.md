# Spec Delta

## REMOVED Requirements

### Requirement: Sketch style

**Reason**: the Sketch style is no longer needed; the viewer's Drawing styles cover the drawn-document
look, and the style's shaders, pass and tests are being removed.

**Migration**: use `drawing-wash` or `drawing-shade` for a drawn look, or `ifc`/`blueprint` for the
other looks. A `?style=sketch` link now opens the mode's default style (`plan` interactively, `ifc`
in a snapshot), like any other unknown style.

## MODIFIED Requirements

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
