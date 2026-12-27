## MODIFIED Requirements

### Requirement: Glazed doors leave room for glass

For each door whose design has glazing, its two stiles (`railWidth`, 100 mm when omitted) plus the
glazing bars SHALL be less than the leaf's width, and its solid lower leaf (`solidHeight`, the
rail width when omitted) plus the head rail (`railWidth`) plus the bars SHALL be less than the
leaf's height. Bars count as (panes − 1) × bar width in
each direction. The leaf is the opening after its design's frame. A sliding door's glazing columns
are its leaves, so across SHALL be tested against the NARROWEST leaf, measured with the same
snapped leaf widths the division builds (the columns' ratios share the leaf width, with no bars
between leaves, the last leaf snapped to the edge); up is unchanged, rows and their bars applying
within each leaf. Across SHALL also count the bars of the leaf's own widest row: each row divides
by its `rowColumns` entry where present, else by `columns` on a non-sliding door or a single pane
on a sliding leaf. The width in the across message SHALL round to whole mm.

#### Scenario: Glazed door too narrow

- **WHEN** a 250 mm wide door uses a glazing design with 100 mm stiles and two columns of panes with 60 mm bars
- **THEN** an ERROR against the door says the stiles and bars leave no glass across

#### Scenario: Glazed door too short

- **WHEN** a 900 mm high door uses a glazing design with a 800 mm solid lower leaf and a 100 mm head rail
- **THEN** an ERROR against the door says the solid leaf and head rail leave no glass up

#### Scenario: Glazed door with room for glass

- **WHEN** a 900 × 2100 door uses a design with a 900 mm solid lower leaf, three columns of panes and 60 mm bars
- **THEN** no ERROR is reported

#### Scenario: Sliding door's narrowest leaf too narrow

- **WHEN** a sliding door 900 mm wide uses a design with four equal columns and a 60 mm frame
- **THEN** an ERROR against the door says the stiles leave no glass across in its narrowest leaf
  (195 mm, less than the 200 mm of stiles)

#### Scenario: Sliding check and division agree at the no-glass boundary

- **WHEN** a sliding door's fractional column ratios place its narrowest leaf at the stiles' width
  up to float drift
- **THEN** the check errors exactly when the division leaves the door plain, and the message's
  width is whole mm
