# Spec Delta

## ADDED Requirements

### Requirement: Glazed doors leave room for glass

For each door whose design has glazing, its two 100 mm stiles plus the glazing bars SHALL be less
than the leaf's width, and its solid lower leaf (`solidHeight`, 100 mm when omitted) plus the head
rail plus the bars SHALL be less than the leaf's height. Bars count as (panes − 1) × bar width in
each direction. The leaf is the opening after its design's frame.

#### Scenario: Glazed door too narrow

- **WHEN** a 250 mm wide door uses a glazing design with 100 mm stiles and two columns of panes with 60 mm bars
- **THEN** an ERROR against the door says the stiles and bars leave no glass across

#### Scenario: Glazed door too short

- **WHEN** a 900 mm high door uses a glazing design with a 800 mm solid lower leaf and a 100 mm head rail
- **THEN** an ERROR against the door says the solid leaf and head rail leave no glass up

#### Scenario: Glazed door with room for glass

- **WHEN** a 900 × 2100 door uses a design with a 900 mm solid lower leaf, three columns of panes and 60 mm bars
- **THEN** no ERROR is reported
