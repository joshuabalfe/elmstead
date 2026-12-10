# Spec Delta

## ADDED Requirements

### Requirement: Glazed doors leave room for glass

For each door whose design has glazing, twice the 100 mm stile plus the glazing bars SHALL be less
than the leaf's width, and the solid lower leaf plus the 100 mm head rail plus the bars SHALL be
less than the leaf's height. The bars count as (panes − 1) × bar width in each direction. The leaf
is what the opening leaves after its design's frame. A door whose design has no glazing is
unchanged.

#### Scenario: Glazed door too narrow

- **WHEN** a 250 mm wide door uses a glazing design with 100 mm stiles and two columns of panes with 60 mm bars
- **THEN** an ERROR against the door says the stiles and bars leave no glass across

#### Scenario: Glazed door too short

- **WHEN** a 900 mm high door uses a glazing design with a 800 mm solid lower leaf and a 100 mm head rail
- **THEN** an ERROR against the door says the solid leaf and head rail leave no glass up

#### Scenario: Glazed door with room for glass

- **WHEN** a 900 × 2100 door uses a design with a 900 mm solid lower leaf, three columns of panes and 60 mm bars
- **THEN** no ERROR is reported
