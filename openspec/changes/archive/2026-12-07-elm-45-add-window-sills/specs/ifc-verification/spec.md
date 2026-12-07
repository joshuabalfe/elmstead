# Spec Delta

## MODIFIED Requirements

### Requirement: Expected volumes

The round-trip SHALL expect:

- wall: side elevation area × thickness (length × height when flat), minus each opening's plan area
  within the wall × its height;
- slab: outline area × thickness;
- door: leaf area × 50 mm plus frame area × 70 mm, except a doorway, which has no filling. A
  panelled leaf is its framework area × 50 mm plus its panel area × 20 mm;
- window: pane area × 50 mm plus frame and bar area × 70 mm, plus the external sill's width at its
  face × 60 mm × 30 mm when one is written.

An opening's plan area SHALL be width × thickness, plus splay × thickness / 2 for a window with a
reveal, where splay is half the thickness × tan(angle).

#### Scenario: Opening does not cut the wall

- **WHEN** a wall's IFC mesh still includes the volume of an opening in it
- **THEN** build reports an ERROR against that wall saying its volume differs from the model

#### Scenario: Splayed opening cut

- **WHEN** a 1200 mm by 1000 mm window in a 400 mm wall has a 45° reveal
- **THEN** the round-trip expects the wall to lose 0.52 m³ for it, not 0.48 m³

#### Scenario: Splay missing from the IFC

- **WHEN** a window has a reveal but its IFC opening is a square box
- **THEN** build reports an ERROR against the wall saying its volume differs from the model

#### Scenario: Gable wall volume

- **WHEN** a pitched wall's IFC mesh volume differs from the area under its top edge × its thickness, minus its openings
- **THEN** build reports an ERROR against that wall saying its volume differs from the model

#### Scenario: Gable running to the floor

- **WHEN** a pitched wall's top edge meets the floor at its ends, so its body is a triangle
- **THEN** the round-trip expects the triangle's area × thickness, the floor-touching stretches contributing no body

#### Scenario: Flat wall volume unchanged

- **WHEN** a flat wall with a `height` and no `profile` is round-tripped
- **THEN** the round-trip expects length × thickness × height, minus its openings, as before

#### Scenario: Panelled door

- **WHEN** an internal 800 mm by 2100 mm door has a 30 mm frame
- **THEN** its expected volume is the framework at 50 mm plus the four panels at 20 mm plus the frame at 70 mm, and build reports no volume error when the IFC matches

#### Scenario: Window sill volume

- **WHEN** a 1200 mm wide wall window has an external sill
- **THEN** the round-trip expects its panes, frame and bars plus 1200 × 60 × 30 mm³ of sill board

#### Scenario: Window sill suppressed

- **WHEN** a wall window has `externalSill: false`
- **THEN** the round-trip expects no sill volume for it

### Requirement: Dormer volumes

The round-trip SHALL expect a dormer's mesh volume, summed over every part that carries its `Tag`,
to be the volume the shared dormer geometry gives: the front wall after its window's cut, the two
cheeks, the dormer roof, and the window's panes, frame and bars and external sill when present. It
SHALL compare the dormer as one element; there is no back wall.

#### Scenario: Dormer volume

- **WHEN** a dormer's summed IFC mesh volume differs from the shared geometry's volume for its
  value
- **THEN** build reports an ERROR against the dormer saying its volume differs from the model

#### Scenario: Dormer roof too thick

- **WHEN** the writer extrudes the dormer roof 20 mm too thick
- **THEN** the dormer's summed volume is larger and the round-trip reports it

#### Scenario: Missing part

- **WHEN** a dormer's cheek is written with no body
- **THEN** the dormer's summed volume is short and the round-trip reports it

#### Scenario: Dormer window sill

- **WHEN** a dormer's window has an external sill
- **THEN** the dormer's expected volume includes the sill board

#### Scenario: Dormer window sill suppressed

- **WHEN** a dormer's window has `externalSill: false`
- **THEN** the dormer's expected volume excludes the sill board
