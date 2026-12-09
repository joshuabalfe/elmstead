# Spec Delta

## MODIFIED Requirements

### Requirement: Shadow casters and receivers

With the sun on, glazing SHALL NOT cast a shadow, the Diff ghost SHALL NOT cast, and geometry of a
shown storey cut by the section plane SHALL NOT cast. A storey hidden by the storey selector or the
Roof notch SHALL remain invisible but SHALL still cast its full silhouette, as if it were shown, so
sunlight does not enter a shown floor through the ceiling or roof above it. Labels, constraint
marks, measurements and outlines SHALL neither cast nor receive. The ground SHALL receive shadows.
Transparency SHALL NOT change which elements cast: a faded element casts its full silhouette.

#### Scenario: Glazing

- **WHEN** the building has glazing and the sun is on
- **THEN** sunlight passes through the glazing and the glazing casts no shadow

#### Scenario: Glazing in a hidden storey

- **WHEN** a hidden storey's glazing lies between the sun and a shown floor
- **THEN** sunlight passes through it, as through glazing in a shown storey

#### Scenario: Section plane

- **WHEN** a storey is shown alone and its resting section plane cuts a downpipe that runs through
  the floor above
- **THEN** the cut-away part of the downpipe casts no shadow

#### Scenario: Diff ghost

- **WHEN** Diff is on and a removed element is drawn as a ghost
- **THEN** the ghost casts no shadow

#### Scenario: Hidden storey

- **WHEN** a storey is hidden by the storey selector or the Roof notch
- **THEN** it is not drawn, but its full silhouette still casts a shadow, so the floor below is shaded
  as if it were there

#### Scenario: Stray instance copies

- **WHEN** a hidden unit's items carry duplicate instance copies placed outside the elements
- **THEN** only the elements themselves cast, with no detached bars on the ground from the copies

#### Scenario: Structural members in a hidden storey

- **WHEN** a hidden unit contains roof truss members, whose geometry the fragments hand over as a
  displaced instance copy
- **THEN** the shadow is the silhouette of the walls, slab and roof that enclose them, with no
  detached bars on the ground from the members

#### Scenario: Overlays

- **WHEN** labels, constraint marks or measurements are shown with the sun on
- **THEN** they are drawn as before and neither cast nor receive a shadow

#### Scenario: Transparency

- **WHEN** Transparency is on with the sun
- **THEN** the shadow is the faded elements' full silhouette

### Requirement: Shadow extent follows the shown model

The viewer SHALL draw complete shadows over the whole model, shown or hidden, and the ground around
it. Switching to a revision or rebuilding a model that changes the extent SHALL keep every shadow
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
- **THEN** its geometry leaves the picture but its silhouette stays in the shadow, and the shadows
  of the storeys that remain are complete
