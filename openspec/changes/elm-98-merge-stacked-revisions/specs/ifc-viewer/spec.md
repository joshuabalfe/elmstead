## ADDED Requirements

### Requirement: Merged elements are drawn

When applied revisions change different fields of one element, the viewer SHALL draw the element with the
merged value, from an IFC that the dev and preview server composes for the stack, and every other element
from the last applied revision that redraws it, as now. Where the server cannot compose it, the viewer SHALL
draw the element from the later revision, and the status line SHALL say that the merged geometry is not
available.

#### Scenario: Two ends of one wall

- **WHEN** `garage-simple` and `dining-extension` are both applied and each changes one end of `wall-garden-boundary`
- **THEN** the wall is drawn from the dining extension's start to the garage's end, and no clash is marked

#### Scenario: No composed IFC

- **WHEN** the composed IFC is not available
- **THEN** the later revision draws the wall whole, and the status line says the merged geometry is not available

## MODIFIED Requirements

### Requirement: Clashes in the stack are shown

When two applied revisions change the same field of an element differently, or one changes and the other
removes it, the viewer SHALL draw the later one's value (the removal, for a removal), mark both revisions'
rows in the tree as clashing, and say in the status line which ids and fields clash and that the later
revision wins. The marks SHALL go when the clash no longer holds.

#### Scenario: Clash marked

- **WHEN** `a` and `b` both change the `end` of `wall-north` differently and both are checked
- **THEN** both rows are marked, and the status line names `wall-north.end` and says `b` wins

#### Scenario: Clash cleared

- **WHEN** the user then unchecks `a`
- **THEN** no row is marked and the status line has no clash

#### Scenario: Revisions that agree

- **WHEN** `a` and `b` change `wall-north` to the same value
- **THEN** no row is marked
