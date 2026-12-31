# Spec Delta

## ADDED Requirements

### Requirement: Ground shadows are projected from the casters

With the sun on, every style's ground shadow SHALL be drawn by projecting the casters' geometry along
the sun's direction onto the ground plane and rasterising it, not by sampling the 3D shadow map. The
silhouette SHALL follow the geometry's own straight edges, anti-aliased, and SHALL NOT show the
shadow-map texel steps at any zoom or sun angle. The shadow map SHALL remain for shadows on surfaces
above the ground.

#### Scenario: Low sun at high zoom

- **WHEN** the sun is at the east or west end of its arc and the view is zoomed closely on a straight
  ground shadow edge
- **THEN** the edge is a straight, anti-aliased line with no staircase steps from a shadow-map grid

#### Scenario: Every style

- **WHEN** any style with the sun on draws a ground shadow
- **THEN** the ground shadow comes from the projected casters, and the sun's shading on walls and other
  surfaces is unchanged

#### Scenario: Ground cut and sunken areas

- **WHEN** the ground is cut away over a sunken slab or under a context model and a projected shadow
  crosses the cut
- **THEN** the drawn ground shadow stops at the cut edge and does not appear in the hole

#### Scenario: Sun off

- **WHEN** the sun is turned off
- **THEN** the projected ground shadow is not drawn and each style shows its no-sun picture

### Requirement: Planar ground shadow casters and fade

The projected ground shadow SHALL obey the same caster rules as the shadow map: glazing, external
ground slabs, the Diff ghost, labels, constraints, measurements and outlines SHALL NOT cast, hidden
storeys SHALL cast through their proxies, and the section plane SHALL clip casters. A fading context
model's ground shadow SHALL be thinned by the lesser of the caster's fade and the ground's fade along
its fade line, vanishing where the ground has fully faded. A fading model's own volume SHALL NOT show
its ground shadow through it in the Drawing styles, while a solid caster's shadow SHALL stay whole.

#### Scenario: Fading run on ground

- **WHEN** the sun is on and a fading context model casts onto ground that is still partly faded
- **THEN** its ground shadow is strong near the solid end and fades with the model and the ground

#### Scenario: Fully faded ground

- **WHEN** a low sun casts a fading model's shadow onto ground past its fade's far end
- **THEN** no ground shadow is drawn there

#### Scenario: Fading model over its own shadow

- **WHEN** a solid or fading caster's shadow falls on the ground behind a fading model in the Drawing
  styles
- **THEN** the shadow is not drawn through the fading model's translucent volume

#### Scenario: Hidden storey and section plane

- **WHEN** a storey is hidden or the section plane cuts a caster above the ground
- **THEN** the hidden storey still shadows the ground through its proxies and the cut-away part casts
  no ground shadow

#### Scenario: Casters turned off

- **WHEN** Context is switched off or a context group is unchecked
- **THEN** its ground shadow disappears with the model

### Requirement: Planar ground shadow covers the ground and follows changes

The projected ground shadow SHALL cover the whole ground the viewer draws and SHALL be redrawn when
the sun, shown model or revision, storey selection, context visibility, ground surface or section
changes. A view change that does not affect the casters, such as orbiting or zooming, SHALL keep the
ground shadow and SHALL draw it without re-projecting the casters.

#### Scenario: Larger revision or wider footprint

- **WHEN** the shown model is switched to a revision or rebuilt with a wider footprint
- **THEN** the ground shadow covers the new footprint with no clipped or missing shadow

#### Scenario: Sun moves

- **WHEN** the sun slider moves
- **THEN** the ground shadow follows the new sun direction

#### Scenario: Context switch and back

- **WHEN** the Context switch is turned off and on again
- **THEN** the ground shadows match a fresh load of the picture
