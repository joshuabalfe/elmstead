# Spec Delta

## MODIFIED Requirements

### Requirement: Custom camera

`?camera=px,py,pz,tx,ty,tz[,zoom]` SHALL place a camera at p looking at t, in scene metres. With
`?proj=ortho` the camera SHALL be orthographic and the optional zoom SHALL set its zoom, 1 when
omitted. Without it the camera SHALL be perspective and a zoom value SHALL be ignored. `?proj=`
without `?camera=` SHALL be removed from the URL. Any other `?proj=` value SHALL mean perspective.

#### Scenario: Camera parameter

- **WHEN** the viewer is opened with a `camera` parameter
- **THEN** the view starts from that position and target

#### Scenario: Six numbers are perspective

- **WHEN** the viewer is opened with `?camera=` and six numbers, and no `proj`
- **THEN** the camera is perspective at that position and target, as before

#### Scenario: Orthographic camera

- **WHEN** the viewer is opened with `?camera=px,py,pz,tx,ty,tz,0.5&proj=ortho`
- **THEN** the camera is orthographic, at that position and target, with zoom 0.5

#### Scenario: Projection alone

- **WHEN** the viewer is opened with `?proj=ortho` and no `camera`
- **THEN** it shows the requested `view`, and the URL no longer has `proj`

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

## ADDED Requirements

### Requirement: Camera follows the URL

The viewer SHALL write the camera to the URL as `camera` and, while orthographic, `proj=ortho`,
once the camera has been still for about a quarter of a second, whatever moved it. Position and
target SHALL be rounded to a millimetre and zoom to four significant figures. The write SHALL
replace `view`, SHALL NOT reload the page, and SHALL NOT add a history entry.

#### Scenario: Moving the camera

- **WHEN** the user pans, zooms or orbits and lets go
- **THEN** the URL's `camera` holds the camera's position, target and, if orthographic, zoom, and `proj=ortho` is present only if the camera is orthographic

#### Scenario: A shared link reopens the view

- **WHEN** the URL written after a move is opened in a new page
- **THEN** the camera has the same position, target, zoom and projection as when it was written

#### Scenario: A camera snap

- **WHEN** the user chooses a camera snap
- **THEN** the URL holds the snap's resulting camera and no `view`

#### Scenario: Snapshot and first-person mode

- **WHEN** the viewer is in snapshot mode, or the First Person switch is on
- **THEN** the URL's `camera` and `proj` are not written

#### Scenario: Another model is framed

- **WHEN** the URL carries `camera` from the last model and the user chooses another model
- **THEN** the new model is framed as for any model change, and the URL then follows that camera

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
