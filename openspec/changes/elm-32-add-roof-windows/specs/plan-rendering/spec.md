## MODIFIED Requirements

### Requirement: Roofs stay off storey plans

A storey plan SHALL NOT draw roofs or roof windows: they lie above the plan's cut. Roofs and roof
windows SHALL NOT add SVG groups, labels with `--ids`, or extent to the plan, and a roof window
SHALL NOT be drawn as an uncut window. The shared overlay renderers SHALL NOT draw them either. A
storey's plan SHALL be byte-identical with and without its roofs and roof windows.

#### Scenario: Attic with a roof

- **WHEN** the attic storey has a roof whose outline overhangs every wall, room and slab
- **THEN** the attic plan SVG is byte-identical to the same storey without the roof, and has no
  `roof` group

#### Scenario: Ids on

- **WHEN** a plan with a roofed storey is rendered with `--ids`
- **THEN** no roof, roof-plane or roof-window id is drawn

#### Scenario: Roof window

- **WHEN** a storey's roof has a roof window
- **THEN** the storey's plan SVG is byte-identical to the same storey without the roof window
