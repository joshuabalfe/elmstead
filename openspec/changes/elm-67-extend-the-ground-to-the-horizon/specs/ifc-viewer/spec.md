# Spec Delta

## ADDED Requirements

### Requirement: Ground reaches the horizon

Beyond the IFC's ground element, in every style that draws the ground and when the model JSON
beside the IFC is present, the viewer SHALL draw a viewer-only horizon field: a flat area at the
same ground level, colour and transparency, joining the slab's outer edge with no seam and
reaching at least 5 km past the building's plan extent, where it fades into the backdrop. It SHALL
NOT be exported, part of the IFC, or part of the sun's shadow receivers.

#### Scenario: Ground to the horizon

- **WHEN** a model is shown in a style that draws the ground
- **THEN** the ground runs from the building to the horizon with no visible edge, in the same
  colour and at the same level as the IFC's slab

#### Scenario: Seamless join

- **WHEN** the ground is shown from above or at a grazing angle
- **THEN** no line or gap shows where the horizon field meets the IFC's slab

#### Scenario: Another viewer

- **WHEN** the IFC is opened in another viewer
- **THEN** its ground is the same finite slab, without the horizon field

#### Scenario: Horizon in blueprint

- **WHEN** the viewer is opened with `?style=blueprint`
- **THEN** no ground is drawn, and no horizon field either

#### Scenario: Horizon in a snapshot

- **WHEN** the viewer is opened with `?snapshot=1` and the ground on
- **THEN** the horizon field is drawn, like the ground

#### Scenario: Transparency

- **WHEN** Transparency is on
- **THEN** the slab and the horizon field are see-through by the same amount, with no visible join

#### Scenario: No model JSON

- **WHEN** the viewer shows an IFC with no building JSON beside it
- **THEN** it draws the IFC's slab alone, with no horizon field, as it already has no derived
  margin, sun decal or plan layers

## MODIFIED Requirements

### Requirement: Ground fades at its edge

The viewer SHALL fade the ground out towards the horizon field's outer rim, in every style that
draws the ground, so it has no hard border. The ground SHALL be solid beside the building, through
the IFC slab's edge, and SHALL reach full transparency at the rim of the horizon field. The fade
SHALL be drawn by the viewer only: the IFC's ground element is unchanged.

#### Scenario: Edge of the ground

- **WHEN** the ground is shown from above
- **THEN** it is solid near the building and gets steadily more transparent towards the horizon,
  with no hard edge

#### Scenario: Other viewers

- **WHEN** the IFC is opened in another viewer
- **THEN** the ground is the same very faintly transparent slab as before, with a hard edge

### Requirement: Ground switch

The viewer SHALL provide a **Ground** switch and `?ground=0|1` that hide or show the ground,
including its horizon field. The switch SHALL be on by default, including in snapshots, and
`?ground=0` SHALL start it off. In `blueprint` style, which draws no ground, the switch is disabled
and shown off (see _Ground switch with blueprint_). The tests that compare pictures SHALL open the
viewer with `?ground=0`.

#### Scenario: Default

- **WHEN** the viewer is opened with no `ground` override, in any style but `blueprint`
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

A storey choice SHALL NOT hide, move or change the ground or its horizon field, and neither SHALL
change how the view is framed. The storey section sweep MAY clip the ground and its horizon field
only where the ground level lies above the lowest shown storey's top. The ground MAY be picked and
measured to, as any element is; the horizon field is not an element and is not picked.

#### Scenario: Storey change

- **WHEN** the user shows a different storey
- **THEN** the ground stays where it is and is not hidden

#### Scenario: Framing

- **WHEN** a model is framed with the ground on and with it off
- **THEN** the framing is identical

#### Scenario: Hovering the ground

- **WHEN** Ids on hover is on and the pointer is over the ground
- **THEN** the hover names the ground, and over the middle of the house it names the floor, not the ground

#### Scenario: Sweeping the ground

- **WHEN** only a storey below the ground level is shown and the section sweep lies below the
  ground
- **THEN** the ground and its horizon field are cut away together, so the storey below is visible
