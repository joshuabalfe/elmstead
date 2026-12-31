# Spec Delta

## ADDED Requirements

### Requirement: Ground shadows follow the casters' edges

In every style that draws a ground shadow (including `blueprint`'s overlay over its grid), with the
sun on, a shadow the sun casts on the IFC ground surface SHALL follow the edges of the casters that
block the light, straight or curved as the geometry is, anti-aliased rather than grid-like steps at
the closest zoom and either end of the sun's arc. It SHALL keep the ground's holes clear and SHALL
NOT be drawn on the horizon field, or with no building JSON or with Ground off.

#### Scenario: Low sun at high zoom

- **WHEN** the sun is at the east or west end of its arc and the view is zoomed closely on a straight
  ground shadow edge
- **THEN** the edge is straight and anti-aliased, with no staircase steps

#### Scenario: Curved silhouette

- **WHEN** a curved caster, such as an arched opening head or a rounded railing, casts onto the ground
  at a close zoom
- **THEN** its ground shadow follows the curve smoothly, with no grid-like steps

#### Scenario: Horizon field and no model JSON

- **WHEN** the sun is on over the horizon field beyond the ground surface, or a model has no building
  JSON
- **THEN** no ground shadow is drawn there

#### Scenario: Sun off and Ground off

- **WHEN** the sun is turned off, or Ground is switched off
- **THEN** no ground shadow is drawn, and with the sun off each style shows its no-sun picture

#### Scenario: Non-ground surfaces unchanged

- **WHEN** the sun is on
- **THEN** shadows on walls, roofs, slabs, excavation surfaces, external ground slabs (grass, soil
  and paving slabs), context surfaces including their flat ground plates, and plan floor fills keep
  the shadow-map shading they had before; the IFC ground (terrain) itself is the ground plane the
  projected shadow is drawn on

### Requirement: Ground shadow casters

The ground shadow SHALL be cast by the same geometry as the sun's other shadows: glazing, the Diff
ghost, labels, constraints, measurements, outlines, and the external ground (terrain and ground,
grass and soil slabs) SHALL NOT cast; Transparency SHALL NOT change what casts; Context hidden by the
switch or a group unchecked SHALL NOT cast.

#### Scenario: Glazing and external ground

- **WHEN** the sun is on and the model has glazing or a grass or soil slab
- **THEN** sunlight passes through the glazing and falls on the grass or soil slab; neither casts a
  ground shadow of its own

#### Scenario: Diff ghost and overlays

- **WHEN** Diff is on, or labels, constraints or measurements are shown with the sun on
- **THEN** the Diff ghost and the overlays cast no ground shadow

#### Scenario: Transparency

- **WHEN** Transparency is on with the sun on
- **THEN** the ground shadow is still every caster's full silhouette

#### Scenario: Context and hidden storeys

- **WHEN** Context is switched off or a context group is unchecked, or a hidden storey holds glazing
  or external ground items
- **THEN** the hidden context's ground shadow disappears, and hidden glazing and external ground cast
  no ground shadow

### Requirement: Hidden storeys, section plane and ground level

A storey hidden by the storey selector or the Roof notch SHALL still cast its full ground silhouette,
with no detached bars from stray copies or structural members. A shown storey cut by the resting
section plane SHALL cast no ground shadow from its cut-away part; context models, which belong to no
storey, SHALL keep casting their full ground silhouette when the sweep cuts their drawing. Geometry
below the ground plane SHALL NOT cast onto it.

#### Scenario: Hidden storey

- **WHEN** a storey is hidden or the Roof notch cuts it from the picture with the sun on
- **THEN** its full silhouette still darkens the ground below it, with no detached bars

#### Scenario: Section plane

- **WHEN** a shown storey is selected alone and its resting section plane cuts a downpipe above the
  floor, with the sun on
- **THEN** the cut-away part of the downpipe casts no ground shadow

#### Scenario: Context under the sweep

- **WHEN** a context model rises above the resting section plane and the sweep cuts its drawing
- **THEN** its ground shadow is still the model's full silhouette

#### Scenario: Below ground

- **WHEN** the model has a basement or a sunken slab and the sun is on
- **THEN** geometry below the ground plane casts no ground shadow outside the ground's cut holes

### Requirement: Fading context models cast ground shadows

A fading context model SHALL cast a ground shadow. At a ground point its shadow strength SHALL be
`f` times a smooth ramp from 0 at `f` ≤ 0.3 to 1 at `f` ≥ 0.5, where `f` is the lesser of the model's
remaining opacity at the casting point and at that ground point along the model's fade line. Where
casters' ground shadows overlap the darkest SHALL win.

#### Scenario: Near the solid end

- **WHEN** a fading context model casts onto ground near its fade's `from`
- **THEN** its ground shadow is as dark as a solid context model's

#### Scenario: Mid fade

- **WHEN** about half the model remains along its fade line at the casting and ground points
- **THEN** its ground shadow is about half as dark as a solid model's

#### Scenario: Fully faded ground

- **WHEN** a low sun casts a fading model's shadow onto ground where the model has fully faded, or a
  third or less of it remains
- **THEN** no ground shadow is drawn there

#### Scenario: Overlap

- **WHEN** a solid caster's shadow overlaps a fading caster's, or a solid context model casts beside it
- **THEN** the overlap is as dark as the solid caster's shadow alone, and a solid context model casts
  a ground shadow like the building

#### Scenario: Separate fade lines

- **WHEN** two fading context models have different fade lines
- **THEN** each model's ground shadow follows its own fade line

### Requirement: Ground shadow behind fading context models

In the post-processed styles (the Drawing styles and `blueprint`), a ground shadow SHALL NOT be drawn
where a fading context model's translucent volume stands in front of the ground, whether the caster
is solid or fading. A solid caster's ground shadow elsewhere SHALL be at full strength. In `ifc` and
`plan` the ground shadow lies in the scene beneath the fading model's translucent fill.

#### Scenario: Solid caster beside a fading model

- **WHEN** a solid house casts a ground shadow beside, and not behind, a fading context model
- **THEN** its ground shadow is the full strength a solid caster gives

#### Scenario: Shadow behind a fading model

- **WHEN** a solid or fading caster's ground shadow falls behind a fading context model in a Drawing
  style or `blueprint`
- **THEN** the shadow is not drawn through the fading model's translucent volume

#### Scenario: Direct styles

- **WHEN** the same models are shown in `ifc` or `plan`
- **THEN** the ground shadow is drawn in the scene beneath the fading model's translucent fill

### Requirement: Ground shadow follows changes

A change to the sun, shown model or revision, stacked layers, resting storey selection and section
plane, Context visibility or a context group, ground surface, Ground switch, Furniture switch, or a
style that shows or hides wall coverings SHALL update the ground shadow and cover the changed extent
with none cut off.

#### Scenario: Larger revision or wider rebuild

- **WHEN** the shown model is switched to a revision or rebuilt with a wider footprint
- **THEN** the ground shadow covers the new footprint with no clipped or missing shadow

#### Scenario: Sun moves

- **WHEN** the sun slider moves
- **THEN** the ground shadow follows the new sun direction

#### Scenario: Storey, context, ground, furniture and coverings

- **WHEN** the storey selection settles, Context or a group is toggled, the ground is switched off or
  on, Furniture is toggled, the style changes between one that draws wall coverings and one that hides
  them, or a stacked revision layer is applied or stepped
- **THEN** the ground shadow matches a fresh load of the picture

### Requirement: View-only changes leave the ground shadow

A camera-only change (orbit, zoom, pan or view), Transparency, and a style switch between styles that
draw the same coverings SHALL leave the same world ground point shadowed with the same shape and
darkness, without re-projecting the ground shadow.

#### Scenario: Camera only

- **WHEN** the user orbits, zooms or pans with the sun and scene unchanged
- **THEN** the same world ground point stays shadowed with the same shape and darkness, and no
  shadow work is redone

#### Scenario: Transparency and same-coverings style

- **WHEN** Transparency is toggled, or the style switches from `ifc` to a Drawing style, or between
  `plan` and `blueprint`
- **THEN** the same world ground point keeps its shadow and no shadow work is redone
