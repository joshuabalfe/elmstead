# Spec Delta

## ADDED Requirements

### Requirement: Wall material display colours

A wall with a `material` SHALL carry an `IfcStyledItem` surface colour of its own `STYLES` entry
(`stone`, `brick` or `timber`), flat or pitched. The three entries SHALL be appended after every
existing entry, each at least 0.02 away in RGB distance from every other entry, so the viewer
recognises them as themselves. A wall without a material SHALL keep the wall colour.

#### Scenario: A stone wall is its own colour

- **WHEN** a model with a stone wall, a timber wall and an unmarked wall is built
- **THEN** the IFC styles the stone wall in the stone colour, the timber wall in the timber colour, and the unmarked wall in the wall colour

#### Scenario: A pitched material wall keeps its material

- **WHEN** a wall with a profile top edge has `material: "stone"`
- **THEN** its IFC surface style is the stone colour

#### Scenario: The new colours are recognised as themselves

- **WHEN** the viewer's `styleOf` looks up each of the three colours
- **THEN** it finds `stone`, `brick` and `timber` respectively, not a wall or any other kind

#### Scenario: Existing class numbers are unchanged

- **WHEN** the three entries are appended
- **THEN** every existing entry keeps its position in `STYLES`, so the blueprint and measured class numbers are unchanged

#### Scenario: An unmarked model is unchanged

- **WHEN** no wall has a `material`
- **THEN** the IFC's wall colours are exactly as before
