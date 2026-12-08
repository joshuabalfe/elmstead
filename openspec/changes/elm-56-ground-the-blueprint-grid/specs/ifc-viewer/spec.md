# Spec Delta

## MODIFIED Requirements

### Requirement: Blueprint style

The `blueprint` style SHALL draw the model as a blueprint print. The paper SHALL be blue, lighter
at the centre of the picture than at its edges, with a drafting grid in metres drawn on the ground
plane at the model's ground level (see _Grids lie at the ground level_), and only on that plane:
no grid is drawn on an upright plane, or anywhere the ground is not seen. The paper SHALL have no
pale halo around the building. The building's surfaces SHALL be flat and unlit, each element class
(walls, slabs, roofs, openings and so on) in its own tone of blue lighter than the paper, with
silhouettes and creases in near-white line-work. Silhouettes SHALL be about 2.5 CSS pixels wide and
creases about 1.5, at every pixel ratio, and anti-aliased. The IFC's ground SHALL NOT be drawn: the
drafting grid stands in for it. The line-work SHALL be found from the building as drawn, cut by the
same storey sweep as the colour picture, and SHALL still draw on a canvas wider than the GPU's
texture limit. The hidden-line dashes SHALL run along the edge they draw, whatever its direction on
the screen.

#### Scenario: Blueprint picture

- **WHEN** a model is shown in `blueprint` style
- **THEN** the background is blue paper, darker at the edges, with a grid on the ground, and the walls, slabs and openings are flat blue fills of their own colours outlined in near-white line

#### Scenario: Elevation

- **WHEN** the model is shown in `blueprint` style from the front, as an elevation
- **THEN** the paper behind the building is plain blue, with no drafting grid drawn over it

#### Scenario: Grid at eye level

- **WHEN** a model is shown in `blueprint` style from a camera just above the ground plane, looking along the ground
- **THEN** the drafting grid is drawn on the ground below the horizon, its lines converging to it, and no grid line is drawn above the horizon or over the building

#### Scenario: Grid when zoomed in

- **WHEN** the user zooms in close in `blueprint` style, keeping the camera pointed at the same place
- **THEN** the drafting grid stays on the ground plane and covers the ground across the picture, with no band of ungridded paper in the foreground

#### Scenario: Line width follows the pixel ratio

- **WHEN** the same view is drawn at pixel ratios 1 and 2 in `blueprint` style
- **THEN** a silhouette is about 2.5 CSS pixels wide in both

#### Scenario: Diff in blueprint

- **WHEN** Diff is on in `blueprint` style
- **THEN** added elements are green and changed elements are yellow

#### Scenario: Deterministic

- **WHEN** the same view is drawn twice in `blueprint` style
- **THEN** the two pictures are identical

### Requirement: Grids lie at the ground level

The grid of the `ifc` style (the viewer's grey grid) and the blueprint's drafting grid SHALL lie at the
model's ground level: `building.groundLevel` (mm on the datum of storey `elevation`), or the datum, 0,
when the model omits it, which is the level of the top face of the IFC's ground. They SHALL NOT lie at
the lowest point of the model or of what is shown, and SHALL NOT move when storeys are shown or hidden,
when the Ground switch changes, when Transparency or Diff changes, or when the style is switched; both
SHALL use the same height. Choosing another model or revision SHALL move them to its ground level. The
`plan` and `sketch` styles draw no grid. The `ifc` grid SHALL read as lines on the ground: with the
ground drawn it SHALL be seen over the ground, and with the ground off it SHALL be seen where the ground
would be. It SHALL NOT flicker or fight with the ground or with a floor slab at the same level, SHALL NOT
be drawn over a floor inside the building, and SHALL be seen from above only, so that from below the
ground it is not drawn over the walls and floors above it. The blueprint's drafting grid SHALL be drawn
on the ground plane only, seen from above only, and SHALL follow the ground's perspective at every
camera height and zoom: its lines converge to the horizon and each level fades as its cells, in that
direction of the screen, approach the size of a pixel.

#### Scenario: A model with no ground level

- **WHEN** the example cottage, which omits `groundLevel`, is shown in `ifc` or `blueprint` style
- **THEN** the grid lies at height 0, the top face of the ground and of the ground floor's slab, and no grid line is drawn over the floor inside

#### Scenario: A model with a ground level and a basement

- **WHEN** a model with `groundLevel` -600 and a basement storey at -2550 is shown in `ifc` style
- **THEN** the grid lies at -0.6 m, on the ground at street level, not under the basement

#### Scenario: Hidden storeys

- **WHEN** only the basement is shown, or only the attic, or the storey selection changes
- **THEN** the grid stays at the ground level, and does not move

#### Scenario: Blueprint

- **WHEN** a model is shown in `blueprint` style, with every storey shown or with the lowest storey hidden
- **THEN** the drafting grid lies at the same height as the `ifc` grid, the model's ground level, and is drawn on the ground plane only

#### Scenario: Ground on and off

- **WHEN** the `ifc` style is shown with the ground on and then with `?ground=0`
- **THEN** the grid is seen as lines over the ground in the first and over the same place in the second, and is at the same height in both

#### Scenario: Floors and below the ground

- **WHEN** the `ifc` style is shown from above with the ground floor's slab at the ground level, and then from below the ground
- **THEN** a floor shows no grid line over it, and from below no grid is drawn over the building

#### Scenario: Blueprint from below the ground

- **WHEN** a model is shown in `blueprint` style from below its ground level
- **THEN** no drafting grid is drawn