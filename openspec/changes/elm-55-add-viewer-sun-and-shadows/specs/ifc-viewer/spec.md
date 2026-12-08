# Spec Delta

## ADDED Requirements

### Requirement: Sun control

The viewer SHALL offer a Sun switch and a slider running from south-east through south to
south-west, with visible labels at both ends and the middle and no clock time. Turning the switch on
SHALL light the model from the middle of the arc; the slider SHALL set the sun's position along it.
The arc SHALL use `site.northAngle` when present and plan north otherwise. The sun SHALL be off by
default.

#### Scenario: Off by default

- **WHEN** the viewer opens with no sun setting in the URL
- **THEN** the Sun switch is off and the picture is lit as it is without this change

#### Scenario: Turning the sun on

- **WHEN** the `ifc` style is shown and the user turns the Sun switch on
- **THEN** the building is lit from the south, the middle of the arc

#### Scenario: Turning the sun on from another style

- **WHEN** a style other than `ifc` is shown and the user turns the Sun switch on
- **THEN** the viewer switches to the `ifc` style, writes `style=ifc` to the URL, and lights the
  building from the south

#### Scenario: Moving the slider

- **WHEN** the user moves the sun slider from its south-east end to its south-west end
- **THEN** the lit facade moves from the building's east side to its west side, and the ground
  shadow moves from the west side to the east side

#### Scenario: Turned model

- **WHEN** the model's `northAngle` is 153 and the slider is at its middle
- **THEN** the ground shadow falls on the building's true-north side, not its plan-north side

#### Scenario: Sun slider arrow keys

- **WHEN** the Sun slider has focus and the user presses an arrow key
- **THEN** the slider moves the sun and the storey and revision selections do not change

#### Scenario: Another style shown

- **WHEN** the sun is on and the user switches away from `ifc`
- **THEN** the Sun switch still reads On, `?sun=` stays in the URL, the slider is disabled with a
  note that the sun is drawn in the `ifc` style, and the picture is identical to that style loaded
  with no `?sun=`

#### Scenario: Turning the sun off

- **WHEN** the user turns the Sun switch off
- **THEN** the `sun` parameter is removed from the URL, the picture returns to today's light, and
  the style stays where it is

### Requirement: Sun URL value

The URL SHALL carry the sun as `?sun=<0..1>`, with 0 at south-east, 0.5 at south and 1 at
south-west. A present, non-empty, finite value SHALL enable the sun at that position, clamped; an
invalid value SHALL be removed and leave the sun off. `?sun=` SHALL NOT change the style by itself:
a link that shows the sun carries `?style=ifc`, and the Sun control writes it when it switches
styles. Changing the control SHALL update the URL without reloading.

#### Scenario: A shared link

- **WHEN** the viewer is opened with `?style=ifc&sun=0.75`
- **THEN** it shows the `ifc` style with the sun three quarters of the way from south-east to
  south-west, and the slider reads that position

#### Scenario: Sun value alone

- **WHEN** the viewer is opened with `?sun=0.75` and no `?style=`
- **THEN** it opens in the normal default style, keeps the sun setting, and shows the sunlit
  picture when the user chooses `ifc`

#### Scenario: Explicit style wins

- **WHEN** the viewer is opened with `?style=plan&sun=0.75`
- **THEN** it shows the `plan` style without sun or shadows, keeps `?sun=0.75`, and switches to the
  sunlit `ifc` picture if the user chooses that style

#### Scenario: South-east end

- **WHEN** the URL has `?style=ifc&sun=0`
- **THEN** the sun is on at south-east, not off, and the slider reads its south-east end

#### Scenario: Invalid value

- **WHEN** the URL has `?sun=afternoon` or an empty `?sun=`
- **THEN** the parameter is removed and the sun is off

#### Scenario: Out-of-range value

- **WHEN** the URL has `?sun=2` or `?sun=-1`
- **THEN** the URL is rewritten to `?sun=1` or `?sun=0` and the sun sits at that end of the arc

#### Scenario: Turning the sun off

- **WHEN** the user turns the Sun switch off
- **THEN** the `sun` parameter is removed from the URL

### Requirement: Sun and shadows in the ifc style

With the sun on in the `ifc` style, the viewer SHALL light the building from the sun's direction
and draw cast shadows: the building and the ground SHALL receive them and the building SHALL cast
them. Lit and unlit ground SHALL be measurably distinct. The light SHALL warm and dim toward the
ends of the arc. Every style other than `ifc` SHALL keep the look it has without the sun.

#### Scenario: Sunlight and shadow

- **WHEN** the `ifc` style is shown with the sun on
- **THEN** one side of the building is lit and it casts a shadow onto visibly darker ground

#### Scenario: Morning and afternoon light

- **WHEN** the slider is near either end of the arc rather than its middle
- **THEN** the light is warmer and dimmer than at midday

#### Scenario: Other styles unchanged

- **WHEN** the sun is on and the user switches away from `ifc`
- **THEN** the picture matches that style loaded with no `?sun=` pixel for pixel

#### Scenario: Switching back

- **WHEN** the user switches from another style back to `ifc`
- **THEN** the sun and its shadows return at the position the slider shows

### Requirement: Shadow casters and receivers

With the sun on in the `ifc` style, glazing SHALL NOT cast a shadow, the Diff ghost SHALL NOT
cast, geometry cut by the section plane SHALL NOT cast, and hidden storeys SHALL NOT cast. Labels,
constraint marks, measurements and outlines SHALL neither cast nor receive. The ground SHALL receive
shadows. Transparency SHALL NOT change which elements cast: a faded element casts its full
silhouette.

#### Scenario: Glazing

- **WHEN** the building has glazing and the sun is on
- **THEN** sunlight passes through the glazing and the glazing casts no shadow

#### Scenario: Section plane

- **WHEN** a storey is shown alone and its resting section plane cuts a downpipe that runs through
  the floor above
- **THEN** the cut-away part of the downpipe casts no shadow

#### Scenario: Diff ghost

- **WHEN** Diff is on and a removed element is drawn as a ghost
- **THEN** the ghost casts no shadow

#### Scenario: Hidden storey

- **WHEN** a storey is hidden
- **THEN** nothing in that storey casts a shadow

#### Scenario: Overlays

- **WHEN** labels, constraint marks or measurements are shown with the sun on
- **THEN** they are drawn as before and neither cast nor receive a shadow

#### Scenario: Transparency

- **WHEN** Transparency is on with the sun
- **THEN** the shadow is the faded elements' full silhouette

### Requirement: Shadow extent follows the shown model

The viewer SHALL draw complete shadows over the whole shown model and the ground around it.
Switching to a revision or rebuilding a model that changes the extent SHALL keep every shadow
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
- **THEN** only the hidden storey's shape disappears from the shadows; the shadows of the storeys
  that remain are complete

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

### Requirement: The sun survives a renderer swap

After a lost WebGL context, the viewer SHALL restore the sun's light, shadows and section clipping,
and the next picture SHALL match the picture before the loss.

#### Scenario: Context loss

- **WHEN** the WebGL context is lost and restored with the sun on
- **THEN** the light, shadows and section clipping are all restored
