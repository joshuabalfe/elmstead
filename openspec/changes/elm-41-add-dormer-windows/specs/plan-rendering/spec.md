# Spec Delta

## ADDED Requirements

### Requirement: Dormers stay off storey plans

A storey plan SHALL NOT draw dormers: they belong to the roof, above the plan's cut. A dormer
SHALL NOT add an SVG group, a label with `--ids`, or extent to the plan, and the shared overlay
renderers SHALL NOT draw it. A storey's plan SHALL be byte-identical with and without its dormers.

#### Scenario: Attic with a dormer

- **WHEN** the attic storey has a dormer whose front wall stands inside the storey's walls
- **THEN** the attic plan SVG is byte-identical to the same storey without the dormer, and has no
  `dormer` group

#### Scenario: Ids on

- **WHEN** a plan with a dormered storey is rendered with `--ids`
- **THEN** no dormer id is drawn

#### Scenario: Viewer overlay

- **WHEN** the viewer draws the plan overlay for a dormered storey
- **THEN** the overlay is the same as without the dormer
