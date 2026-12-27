## MODIFIED Requirements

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
