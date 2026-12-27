## MODIFIED Requirements

### Requirement: Windows leave room for glass

For each window, roof window or dormer window with a design, twice the frame width plus the
glazing bars SHALL be less than the window's width across and its height up. The bars count as
(panes − 1) × bar width in each direction; across, the panes are the widest row's columns —
the longest `rowColumns` entry when present, else `columns`. A roof window's height is measured
up the slope; a dormer window's height is vertical, in its front wall.

#### Scenario: Frame and bars too wide

- **WHEN** a 300 mm wide window uses a design with a 100 mm frame and three columns of panes with 60 mm bars
- **THEN** an ERROR against the window says the frame and bars leave no glass across

#### Scenario: Roof window too short for its frame

- **WHEN** a roof window 150 mm high up the slope uses a design with a 100 mm frame
- **THEN** an ERROR against the roof window says the frame and bars leave no glass up

#### Scenario: Dormer window too narrow for its frame

- **WHEN** a dormer window 150 mm wide uses a design with a 100 mm frame
- **THEN** an ERROR against the dormer's window says the frame and bars leave no glass across

#### Scenario: A row wider than columns

- **WHEN** a 1200 mm wide window's design has two columns but a `rowColumns` entry of 21 panes
  with 60 mm bars and the default frame
- **THEN** an ERROR against the window says the frame and the bars between 21 panes leave no
  glass across

#### Scenario: Rows narrower than columns

- **WHEN** a 1200 mm wide window's design has three columns with 600 mm bars but every
  `rowColumns` entry is a single pane
- **THEN** no error: the rows' own single pane leaves glass across, and `columns` invents no bars
