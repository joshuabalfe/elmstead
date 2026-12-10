# Spec Delta

## MODIFIED Requirements

### Requirement: Ground in the viewer

In every viewer style except `blueprint` the viewer SHALL draw the IFC's ground element: a slab at
the building's ground level, wider than the building on every side by the IFC ground's derived
margin (at least 5 m, and enough to cover the building's longest shadow at the sun's lowest
elevation), with a hole wherever the ground surface is cut — where the building stands and over a
slab whose top is below the ground level — so a storey below the ground or a sunken area is not
covered. The level SHALL be the model's `groundLevel`, 0 when omitted. The ground SHALL be in its
own colour and very faintly transparent (10%), and its top face SHALL be drawn in plan style too,
where the tops of floor slabs are not.

#### Scenario: Building with a street level

- **WHEN** a model sets `groundLevel` to its street level and is shown
- **THEN** the ground is drawn at the street level and extends the IFC ground's derived margin
  beyond the building's plan extent on every side, which is at least 5 m

#### Scenario: A tall building's ground

- **WHEN** the building's tallest point stands 9 m above the ground level
- **THEN** the ground extends at least 25 m beyond the building's plan extent, so the sun's shadow
  at the ends of the arc lands on the ground

#### Scenario: A storey below the ground shows

- **WHEN** a model's basement lies below the ground level and is shown
- **THEN** the ground does not cover the basement's footprint, so its walls and rooms can be seen

#### Scenario: A sunken slab shows

- **WHEN** a model has a slab whose top is below the ground level and is shown
- **THEN** the ground does not cover that slab, so the sunken area can be seen

#### Scenario: Default ground level

- **WHEN** a model omits `groundLevel` and is shown
- **THEN** the ground is at 0 mm, the ground floor's level

#### Scenario: Default style

- **WHEN** the viewer is opened with no `style` parameter and not as a snapshot
- **THEN** the viewer is in plan style and the ground is drawn

#### Scenario: Ground in another style

- **WHEN** the viewer is opened with `?style=sketch`
- **THEN** the ground is drawn, in that style's look

#### Scenario: Ground in blueprint

- **WHEN** the viewer is opened with `?style=blueprint`
- **THEN** the ground is not drawn, because the blueprint's drafting grid stands in for it, and the
  Ground switch is disabled and shown off, with a note that says so
