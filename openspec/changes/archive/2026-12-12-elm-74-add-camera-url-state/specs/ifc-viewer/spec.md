# Spec Delta

## MODIFIED Requirements

### Requirement: Custom camera

`?camera=px,py,pz,tx,ty,tz[,zoom]` SHALL place a camera at p looking at t, in scene metres. It SHALL be
perspective, or orthographic with `?proj=ortho`, when the optional zoom SHALL set its zoom, 1 when
omitted. A `camera` with an empty or non-numeric part SHALL fail visibly, not read as zero.

#### Scenario: Camera parameter

- **WHEN** the viewer is opened with a `camera` parameter
- **THEN** the view starts from that position and target

#### Scenario: Six numbers are perspective

- **WHEN** the viewer is opened with `?camera=` and six numbers, and no `proj`
- **THEN** the camera is perspective at that position and target, as before

#### Scenario: Orthographic camera

- **WHEN** the viewer is opened with `?camera=px,py,pz,tx,ty,tz,0.5&proj=ortho`
- **THEN** the camera is orthographic, at that position and target, with zoom 0.5

#### Scenario: A truncated camera

- **WHEN** the viewer is opened with `?camera=1,2,3,,5,6`
- **THEN** it reports an error and does not open the model at a camera with a zero coordinate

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
target SHALL be rounded to a micrometre, which keeps the Top view's heading, and zoom to six
significant figures. The zoom SHALL not depend on the window's size history, and the commas SHALL
be written as commas. The write SHALL replace `view`, SHALL NOT reload the page, and SHALL NOT add
a history entry.

#### Scenario: Moving the camera

- **WHEN** the user pans, zooms or orbits and lets go
- **THEN** the URL's `camera` holds the camera's position, target and, if orthographic, zoom, and `proj=ortho` is present only if the camera is orthographic

#### Scenario: A readable address

- **WHEN** the URL has been written after a move
- **THEN** the address bar shows `camera=` followed by the numbers separated by commas, not percent-encoded

#### Scenario: A shared link reopens the view

- **WHEN** the URL written after a move is opened in a new page
- **THEN** the camera has the same position, target, zoom and projection as when it was written

#### Scenario: A resized window

- **WHEN** the window is resized, the user zooms an orthographic view, and the URL is opened in a new page
- **THEN** the new page shows the same height at the target as the page the URL was written from

#### Scenario: A turned plan

- **WHEN** a model with a `northAngle` is in its Top view, the user zooms, and the URL is opened in a new page
- **THEN** the new page's plan is turned the same way, to within half a degree

#### Scenario: A camera snap

- **WHEN** the user chooses a camera snap
- **THEN** the URL holds the snap's resulting camera and no `view`

#### Scenario: Snapshot and first-person mode

- **WHEN** the viewer is in snapshot mode, or the First Person switch is on
- **THEN** the URL's `camera` and `proj` are not written

#### Scenario: Another model is framed

- **WHEN** the URL carries `camera` from the last model and the user chooses another model
- **THEN** the new model is framed as for any model change, the URL drops the last model's camera at once, and it then follows the new camera

#### Scenario: A model that did not open

- **WHEN** the URL names a model that fails to load and the user chooses another model
- **THEN** the other model is framed as usual and does not take the URL's camera

### Requirement: Camera projection and zoom in the URL

An orthographic zoom in `?camera=` SHALL be measured against the frustum the camera starts with, so
a window of any size history shows the same height at the target. `?proj=` without `?camera=` SHALL
be removed from the URL, and any `?proj=` value other than `ortho` SHALL mean perspective. A zoom in
a perspective `?camera=` SHALL be ignored.

#### Scenario: Zoom in a perspective camera

- **WHEN** the viewer is opened with seven numbers in `camera` and no `proj`
- **THEN** the camera is perspective and the zoom is ignored

#### Scenario: Projection alone

- **WHEN** the viewer is opened with `?proj=ortho` and no `camera`
- **THEN** it shows the requested `view`, and the URL no longer has `proj`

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
