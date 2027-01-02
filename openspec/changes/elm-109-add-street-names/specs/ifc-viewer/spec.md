# Spec Delta

## ADDED Requirements

### Requirement: Street names in the viewer

The viewer SHALL draw each street's name as flat text lying on the carriageway at the model's ground level, along the street's centreline, centred at the middle of the run's length and aligned with the segment there, reading left to right (bottom to top when near vertical) from true north. It SHALL be bold, unlit, occluded by the building, and drawn in every view and style, including the top view, whatever the storeys or context groups shown.

#### Scenario: Flat on the road

- **WHEN** a model with a street is opened
- **THEN** the street's name lies flat at the model's ground level along the centreline of its carriageway

#### Scenario: Occluded by the building

- **WHEN** a building lies between the camera and a street name
- **THEN** the building hides the part of the name behind it

#### Scenario: Top view reads upright

- **WHEN** the viewer is in the top view, true north up
- **THEN** each street name reads left to right, or bottom to top when near vertical

#### Scenario: Every style

- **WHEN** the viewer switches between the plan, IFC, blueprint and drawing styles
- **THEN** the street names are drawn in each style

#### Scenario: Storeys and context do not hide the name

- **WHEN** only an upper storey is shown, or a context group is hidden
- **THEN** the street names are still drawn

### Requirement: Street name visibility

Street names SHALL be drawn by default, including in snapshots. `?streets=0` SHALL hide them. The **Room Labels** switch and `?labels=0`, the **Ground** switch and `?ground=0`, the **Context** switch and `?contextOff=` SHALL NOT hide street names. A model with no streets SHALL draw none.

#### Scenario: Snapshot

- **WHEN** the viewer is opened with `?snapshot=1`
- **THEN** street names are drawn

#### Scenario: Streets off

- **WHEN** the viewer is opened with `?streets=0`
- **THEN** no street name is drawn

#### Scenario: Labels off

- **WHEN** the viewer is opened with `?labels=0`
- **THEN** room labels and dimensions are hidden and street names are still drawn

#### Scenario: Ground off

- **WHEN** the viewer is opened with `?ground=0`
- **THEN** the ground is hidden and street names are still drawn

#### Scenario: Context off

- **WHEN** the viewer is opened with `?context=0`
- **THEN** context is hidden and street names are still drawn

#### Scenario: No streets

- **WHEN** a model has no `streets`
- **THEN** no street name is drawn and the viewer is unchanged

### Requirement: Street names frame with adjacent streets

The default camera and snapshot framing SHALL include the text rectangle of every street whose carriageway comes within 2000 mm of the model-wide plan extent while street names are drawn, and SHALL NOT change for a street beyond that band. A model with no such street, or with `?streets=0`, SHALL be framed as a model with no streets.

#### Scenario: Adjacent street framed in snapshots

- **WHEN** `render` takes 3D snapshots of a model with a street whose carriageway comes within 2000 mm of its model-wide plan extent
- **THEN** the frame includes the street's text rectangle and the name is visible in the snapshots

#### Scenario: Far street not framed

- **WHEN** a model's only street has its carriageway beyond 2000 mm of the model-wide plan extent
- **THEN** the frame is the same as for the model with no streets

#### Scenario: Streets off

- **WHEN** the viewer is opened with `?streets=0`
- **THEN** the frame is the same as for the model with no streets

#### Scenario: No streets

- **WHEN** a model has no streets
- **THEN** its framing is unchanged

## MODIFIED Requirements

### Requirement: Snapshot cameras

The snapshot cameras SHALL be perspective `sw`, `se`, `ne` and `nw`, at the model's plan corners,
and an orthographic `top`, true north up.
Snapshots SHALL show the IFC's own colours with room labels and dimensions off, apart from the
stair readability presentation and street names, which snapshots keep so the steps and streets read
there too.

#### Scenario: One snapshot per camera

- **WHEN** `render` writes a model's snapshots
- **THEN** there are five, `sw`, `se`, `ne`, `nw` and `top`, in the IFC's colours (stairs in their
  readability presentation) with no room labels or dimensions and with street names drawn

#### Scenario: Snapshots of a turned model

- **WHEN** `render` writes the snapshots of a model whose `northAngle` is 153°
- **THEN** `3d-top.png` has true north up, and the corner snapshots show the same plan corners as before
