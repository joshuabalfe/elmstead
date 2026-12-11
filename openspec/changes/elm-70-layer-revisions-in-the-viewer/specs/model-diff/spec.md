## ADDED Requirements

### Requirement: A revision's diff is a patch

Applying a revision's diff to the model it was computed against SHALL give back the revision: each
added element is added to its storey (or to the components) with the revision's value, each
removed element is removed, and each changed element is replaced by the revision's value, all by
id. Applying the diffs of several revisions in order SHALL replace, add or remove an id as the last diff
that lists it says, and SHALL report each id that two diffs list with different values as a clash.

#### Scenario: Round trip

- **WHEN** a revision's diff against its base is applied to the base
- **THEN** every element has the id and value it has in the revision, and no other element is left

#### Scenario: Nested revision

- **WHEN** a nested revision's diff against its parent is applied to the parent
- **THEN** the result is the nested revision

#### Scenario: Two revisions on different elements

- **WHEN** one revision changes `window-living` and another adds a porch, and both diffs are applied to the base in either order
- **THEN** the result has the changed window and the porch, and no clash is reported

#### Scenario: Two revisions on one element

- **WHEN** two revisions change `wall-north` differently and their diffs are applied in order
- **THEN** the result has the later revision's `wall-north`, and `wall-north` is reported as a clash

#### Scenario: Same result is not a clash

- **WHEN** two revisions change `wall-north` to the same value
- **THEN** no clash is reported
