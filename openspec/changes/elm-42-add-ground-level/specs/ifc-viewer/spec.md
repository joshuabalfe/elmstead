# Spec Delta

## ADDED Requirements

### Requirement: Ground in the viewer

In both viewer styles (`plan` and `ifc`) the viewer SHALL draw the IFC's ground element: a slab at
the building's ground level, 5 m wider than the building on every side, with a hole where the
building stands, so a storey below the ground is not covered. The level SHALL be the model's
`groundLevel`, 0 when omitted. The ground SHALL be in its own colour and very faintly transparent (10%), and its top face SHALL be drawn in plan style too, where the tops of floor slabs are not.

#### Scenario: Building with a street level

- **WHEN** a model sets `groundLevel` to its street level and is shown
- **THEN** the ground is drawn at the street level and extends 5 m beyond the building's plan extent on every side

#### Scenario: A storey below the ground shows

- **WHEN** a model's basement lies below the ground level and is shown
- **THEN** the ground does not cover the basement's footprint, so its walls and rooms can be seen

#### Scenario: Default ground level

- **WHEN** a model omits `groundLevel` and is shown
- **THEN** the ground is at 0 mm, the ground floor's level

#### Scenario: Default style

- **WHEN** the viewer is opened with no `style` parameter and not as a snapshot
- **THEN** the viewer is in plan style and the ground is drawn

### Requirement: Ground fades at its edge

The viewer SHALL fade the ground out towards its outer edge, in both styles, so it has no hard border.
The ground SHALL be solid beside the building and SHALL reach full transparency at the outer edge of
its margin. The fade SHALL be drawn by the viewer only: the IFC's ground element is unchanged.

#### Scenario: Edge of the ground

- **WHEN** the ground is shown from above
- **THEN** it is solid near the building and gets steadily more transparent outwards, with no hard edge

#### Scenario: Other viewers

- **WHEN** the IFC is opened in another viewer
- **THEN** the ground is the same very faintly transparent slab as before, with a hard edge

### Requirement: Ground switch

The viewer SHALL provide a **Ground** switch and `?ground=0|1` that hide or show the ground. The
switch SHALL be on by default, including in snapshots, and `?ground=0` SHALL start it off. The
tests that compare pictures SHALL open the viewer with `?ground=0`.

#### Scenario: Default

- **WHEN** the viewer is opened with no `ground` override
- **THEN** the ground is drawn and the **Ground** switch is on

#### Scenario: Ground off

- **WHEN** the viewer is opened with `?ground=0`
- **THEN** no ground is drawn and the **Ground** switch is off

#### Scenario: Switched in the viewer

- **WHEN** the user turns **Ground** off and then on
- **THEN** the ground disappears and comes back, and no other element changes, and the URL says `ground=0` while it is off

#### Scenario: Snapshot without the ground

- **WHEN** the viewer is opened with `?snapshot=1&ground=0`
- **THEN** the snapshot has no ground

#### Scenario: Plan-versus-3D comparison

- **WHEN** the plan-versus-3D comparison renders the viewer's top view
- **THEN** it does so with `?ground=0`, and the comparison is unchanged

### Requirement: Ground belongs to no storey

A storey choice SHALL NOT hide, move or change the ground, and the ground SHALL NOT change how the
view is framed. The storey section sweep MAY clip it only where the ground level lies above the
lowest shown storey's top. The ground MAY be picked and measured to, as any element is.

#### Scenario: Storey change

- **WHEN** the user shows a different storey
- **THEN** the ground stays where it is and is not hidden

#### Scenario: Framing

- **WHEN** a model is framed with the ground on and with it off
- **THEN** the framing is identical

#### Scenario: Hovering the ground

- **WHEN** Ids on hover is on and the pointer is over the ground
- **THEN** the hover names the ground, and over the middle of the house it names the floor, not the ground
