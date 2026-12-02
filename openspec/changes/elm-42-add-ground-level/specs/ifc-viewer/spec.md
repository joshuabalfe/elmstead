# Spec Delta

## ADDED Requirements

### Requirement: Ground level mesh

In both viewer styles (`plan` and `ifc`) the viewer SHALL draw the building's ground level as a
thin, translucent mesh at that level, covering the plan extent of the building and a margin of 2 m
beyond it on every side. The level SHALL be the model's `groundLevel`, 0 when omitted. The mesh
SHALL sit clear of the slabs, so it does not flicker against a floor or ground slab at the same
level.

#### Scenario: Building with a street level

- **WHEN** a model sets `groundLevel` to its street level and is shown
- **THEN** a translucent mesh, with an opacity below 1, lies at the street level and extends 2 m beyond the building's plan extent on every side

#### Scenario: Default ground level

- **WHEN** a model omits `groundLevel` and is shown
- **THEN** the mesh lies at 0 mm, the ground floor's level

#### Scenario: Default style

- **WHEN** the viewer is opened with no `style` parameter and not as a snapshot
- **THEN** the viewer is in plan style and the ground mesh is drawn

#### Scenario: Mesh against a ground slab

- **WHEN** a ground slab's top is at exactly the ground level
- **THEN** the slab and the mesh do not flicker against each other

### Requirement: Ground switch

The viewer SHALL provide a **Ground** switch and `?ground=0|1` that hide or show the ground mesh.
The switch SHALL be on by default, including in snapshots, and `?ground=0` SHALL start it off. The
tests that compare pictures SHALL open the viewer with `?ground=0`.

#### Scenario: Default

- **WHEN** the viewer is opened with no `ground` override
- **THEN** the ground mesh is drawn and the **Ground** switch is on

#### Scenario: Ground off

- **WHEN** the viewer is opened with `?ground=0`
- **THEN** no ground mesh is drawn and the **Ground** switch is off

#### Scenario: Switched in the viewer

- **WHEN** the user turns **Ground** off and then on
- **THEN** the mesh disappears and comes back, and no other element changes

#### Scenario: Snapshot without the ground

- **WHEN** the viewer is opened with `?snapshot=1&ground=0`
- **THEN** the snapshot has no ground mesh

#### Scenario: Plan-versus-3D comparison

- **WHEN** the plan-versus-3D comparison renders the viewer's top view
- **THEN** it does so with `?ground=0`, and the comparison is unchanged

### Requirement: Ground mesh is inert

The ground mesh SHALL NOT be picked, snapped to or measured against, SHALL NOT count as a floor in
walk mode, SHALL NOT change how the view is framed, and SHALL NOT be faded or moved by a storey
change. The storey section sweep MAY clip it only where the ground level lies above the lowest
shown storey's top.

#### Scenario: Picking through the mesh

- **WHEN** the user picks, or measures to, an element that lies under the ground mesh
- **THEN** the element is picked and the mesh is not

#### Scenario: Framing

- **WHEN** a model is framed with the ground mesh on and with it off
- **THEN** the framing is identical

#### Scenario: Storey change

- **WHEN** the user shows a different storey
- **THEN** the ground mesh stays at the ground level and is not faded
