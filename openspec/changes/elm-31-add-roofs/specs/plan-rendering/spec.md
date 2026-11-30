# Spec Delta

## ADDED Requirements

### Requirement: Roofs stay off storey plans

A storey plan SHALL NOT draw roofs: they lie above the plan's cut. Roofs SHALL NOT add SVG groups,
labels with `--ids`, or extent to the plan. The shared overlay renderers SHALL NOT draw them either.
A storey's plan SHALL be byte-identical with and without its roofs.

#### Scenario: Attic with a roof

- **WHEN** the attic storey has a roof whose outline overhangs every wall, room and slab
- **THEN** the attic plan SVG is byte-identical to the same storey without the roof, and has no
  `roof` group

#### Scenario: Ids on

- **WHEN** a plan with a roofed storey is rendered with `--ids`
- **THEN** no roof or roof-plane id is drawn
