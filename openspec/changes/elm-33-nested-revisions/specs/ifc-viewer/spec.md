# Spec Delta

## MODIFIED Requirements

### Requirement: Revision tree

Beneath the model picker the viewer SHALL show the shown model's states as a tree: an Existing row
with the model's built top-level revisions as child rows, or no children when it has none. Model and revision
names SHALL be rendered as text. A model whose base is not built SHALL have its Existing row disabled.

#### Scenario: Model with revisions

- **WHEN** the viewer shows `elmstead` and `out/` holds `elmstead@rear-extension.ifc`
- **THEN** the tree shows `Existing` with `rear-extension` beneath it

#### Scenario: Only a revision built

- **WHEN** `out/` holds `elmstead@rear-extension.ifc` but no `elmstead.ifc`
- **THEN** the tree shows `Existing` disabled, with `rear-extension` beneath it selected

### Requirement: Revision tree selection

Choosing a revision row SHALL write `?model=` with that revision's full output name, such as
`<model>@<revision>` or `<model>@<revision>@<nested>`, or `<model>` for Existing, and SHALL switch
in place without moving the camera. Choosing Existing SHALL be disabled when the base is not built,
and choosing a revision row SHALL be disabled when that revision is not built. A model with no
revisions SHALL show Existing alone, with no revision rows.

#### Scenario: Choosing a revision

- **WHEN** the viewer shows `elmstead` and the user chooses the `rear-extension` row
- **THEN** the revision is drawn and the URL's `model` parameter is `elmstead@rear-extension`

#### Scenario: Back to the existing building

- **WHEN** the viewer shows a revision and the user chooses the `Existing` row
- **THEN** the base model is drawn and the URL's `model` parameter is `elmstead`

#### Scenario: No revisions

- **WHEN** the shown model has no revisions in `out/`
- **THEN** the tree shows the Existing row alone, with no children

#### Scenario: Base not built

- **WHEN** only revisions of the shown model have been built
- **THEN** its Existing row is disabled and the first revision is shown

#### Scenario: Choosing a nested revision

- **WHEN** the viewer shows `elmstead@rear-extension` and the user chooses the `roof-terrace` row beneath it
- **THEN** the nested revision is drawn, the camera has not moved, and the URL's `model` parameter is `elmstead@rear-extension@roof-terrace`

### Requirement: Revision tree shows the selection

`?model=` naming a revision SHALL open that revision with every row above it expanded and its row
selected. The tree SHALL expand the rows above the selection when the selection changes.

#### Scenario: Shared link

- **WHEN** the viewer is opened with `?model=elmstead@rear-extension`
- **THEN** the tree expands, selects `rear-extension`, and the revision is drawn

#### Scenario: Selection changes

- **WHEN** the user steps to a revision while the tree is collapsed
- **THEN** the tree expands and the revision row is selected

#### Scenario: Shared link to a nested revision

- **WHEN** the viewer is opened with `?model=elmstead@rear-extension@roof-terrace`
- **THEN** `Existing` and `rear-extension` are expanded, `roof-terrace` is selected, and the nested revision is drawn

### Requirement: Revision keyboard shortcut

Arrow Right SHALL choose the next entry in the revision tree, and Arrow Left the previous one, with
the same effect as choosing it. The entries SHALL be taken in depth-first order: Existing, then
each built revision in name order, each followed by its own nested revisions in the same order.
Rows that are disabled SHALL be skipped. Neither key SHALL wrap. The tooltips of the Existing row
when there are revisions and of the revision rows SHALL name the keys.

#### Scenario: Step to a revision

- **WHEN** the viewer shows the base and the user presses Arrow Right
- **THEN** the first revision is drawn and the camera has not moved

#### Scenario: Step back

- **WHEN** the viewer shows the first revision and the user presses Arrow Left
- **THEN** the existing building is drawn

#### Scenario: No wrap

- **WHEN** the last revision is shown and the user presses Arrow Right
- **THEN** nothing changes

#### Scenario: Existing not built

- **WHEN** the base is not built, the first revision is shown, and the user presses Arrow Left
- **THEN** nothing changes

#### Scenario: Into a nested revision

- **WHEN** `out/` holds `elmstead`, `elmstead@porch`, `elmstead@rear-extension` and `elmstead@rear-extension@roof-terrace`, the viewer shows `rear-extension`, and the user presses Arrow Right
- **THEN** `roof-terrace` is drawn

#### Scenario: Out of a nested revision

- **WHEN** `out/` holds `elmstead`, `elmstead@porch`, `elmstead@porch@bench` and `elmstead@rear-extension`, the viewer shows `bench`, and the user presses Arrow Right
- **THEN** `rear-extension` is drawn

#### Scenario: Unbuilt parent skipped

- **WHEN** `out/` holds `elmstead` and `elmstead@rear-extension@roof-terrace` but no `elmstead@rear-extension`, the viewer shows the base, and the user presses Arrow Right
- **THEN** `roof-terrace` is drawn

## ADDED Requirements

### Requirement: Nested revisions in the revision tree

Each revision row SHALL have that revision's built nested revisions as its child rows, at any
depth, in name order, each showing only its own revision name. A revision that is not built but has
a built nested revision SHALL have a disabled row, so its nested revisions keep their place.

#### Scenario: Nested revision

- **WHEN** `out/` holds `elmstead.ifc`, `elmstead@rear-extension.ifc` and `elmstead@rear-extension@roof-terrace.ifc`
- **THEN** the tree shows `Existing`, with `rear-extension` beneath it and `roof-terrace` beneath `rear-extension`

#### Scenario: Parent not built

- **WHEN** `out/` holds `elmstead.ifc` and `elmstead@rear-extension@roof-terrace.ifc` but no `elmstead@rear-extension.ifc`
- **THEN** the tree shows `rear-extension` disabled beneath `Existing`, with `roof-terrace` beneath it

#### Scenario: One model in the picker

- **WHEN** `out/` holds `elmstead@rear-extension@roof-terrace.ifc`
- **THEN** the model picker lists `elmstead` once and lists no name containing `@`

### Requirement: Diff compares a nested revision with its parent

For a nested revision, Diff mode, its changes panel, its ghosts and its Diff snapshots SHALL compare
it with its parent revision, using the parent's building JSON and IFC in place of the base model's.
When the parent's IFC is not in `out/`, the status line and the `render` WARNING SHALL name the
parent revision to build. A rebuilt parent SHALL refresh the diff as a rebuilt base does. The
**Revision Diff** tooltip SHALL name what the shown revision is compared with.

#### Scenario: Only this step's changes

- **WHEN** Diff mode is on and the viewer shows `elmstead@rear-extension@roof-terrace`, which adds one railing to `rear-extension`
- **THEN** only the railing is coloured as added, and nothing `rear-extension` changed from Existing is coloured

#### Scenario: Ghosts from the parent

- **WHEN** Diff mode is on for a nested revision that removes a wall its parent added
- **THEN** that wall is drawn as a ghost where it stood in the parent revision

#### Scenario: Parent not built

- **WHEN** Diff mode is turned on for a nested revision whose parent's IFC is not in `out/`
- **THEN** added and changed elements are coloured, no ghosts are drawn, and the status line says to build the parent revision

#### Scenario: Nested Diff snapshots

- **WHEN** `render` runs on a built nested revision whose parent is built
- **THEN** it writes five `<name>.3d-diff-<view>.png` snapshots, with ghosts drawn from the parent's IFC

#### Scenario: Rebuilt parent

- **WHEN** Diff mode is on for `elmstead@rear-extension@roof-terrace` and `elmstead@rear-extension` is rebuilt
- **THEN** the diff, colours and ghosts follow the rebuilt parent without the user choosing the revision again

#### Scenario: Tooltip names the parent

- **WHEN** the viewer shows `elmstead@rear-extension@roof-terrace`
- **THEN** the **Revision Diff** tooltip says it compares with `rear-extension`, and for `elmstead@rear-extension` it says Existing
