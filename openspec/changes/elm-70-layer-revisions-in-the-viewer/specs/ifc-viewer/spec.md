## ADDED Requirements

### Requirement: Revisions are drawn as a stack of layers

The viewer SHALL draw the checked revisions as a stack applied in the order they were checked, each
as a patch (see _A revision's diff is a patch_) on Existing. Each element SHALL be drawn from the
last revision in the applied part of the stack whose diff adds or changes it, from Existing when no
applied revision lists it, and not at all when the last applied revision to list it removes it. No
element SHALL be drawn twice. With one revision checked, the picture SHALL be that revision's own,
and with none, Existing's.

#### Scenario: Two revisions that do not overlap

- **WHEN** `rear-extension` adds a rear room, `porch` adds a porch, and both are checked
- **THEN** Existing, the rear room and the porch are all drawn, each once

#### Scenario: Later revision wins

- **WHEN** `a` and `b` both change `wall-north`, differently, and `a` was checked first
- **THEN** `wall-north` is drawn as `b` has it, and `a`'s version is not drawn

#### Scenario: Removed in the stack

- **WHEN** a checked revision removes `wall-rear-kitchen`
- **THEN** that wall is not drawn

#### Scenario: Removed, then changed

- **WHEN** `a` removes `wall-rear-kitchen`, `b` changes it, and `b` was checked after `a`
- **THEN** the wall is drawn as `b` has it

#### Scenario: One revision checked

- **WHEN** only `rear-extension` is checked
- **THEN** the picture matches `rear-extension` shown alone

#### Scenario: Camera stays put

- **WHEN** a revision is checked or unchecked
- **THEN** the camera, projection and framing are exactly as they were, and no frame shows a partly applied stack

### Requirement: Clashes in the stack are shown

When two applied revisions list the same id with different values, the viewer SHALL draw the later
one's value, mark both revisions' rows in the tree as clashing, and say in the status line which ids clash and
that the later revision wins. The marks SHALL go when the clash no longer holds.

#### Scenario: Clash marked

- **WHEN** `a` and `b` both change `wall-north` differently and both are checked
- **THEN** both rows are marked, and the status line names `wall-north` and says `b` wins

#### Scenario: Clash cleared

- **WHEN** the user then unchecks `a`
- **THEN** no row is marked and the status line has no clash

#### Scenario: Revisions that agree

- **WHEN** `a` and `b` change `wall-north` to the same value
- **THEN** no row is marked

### Requirement: Revision stack in the URL

The viewer SHALL write the stack to `?revisions=`, as the revisions' names below the model, comma
separated, in the order they were checked, and SHALL remove the parameter when none is checked.
`?model=` SHALL name the model alone. Opening a URL SHALL restore the stack, in that order, with
the tree rows checked. `?model=<model>@<revision>` with no `?revisions=` SHALL open as that revision checked
(for a nested revision, its parents first), and the viewer SHALL write the new form back. A name in
`?revisions=` that is not built SHALL be left out, with the status line saying so.

#### Scenario: Checking appends

- **WHEN** the user checks `rear-extension`, then `porch`
- **THEN** the URL has `model=elmstead` and `revisions=rear-extension,porch`

#### Scenario: Shared link

- **WHEN** the viewer is opened with `?model=elmstead&revisions=porch,rear-extension`
- **THEN** both rows are checked, `porch` is applied first, and `rear-extension` wins any clash

#### Scenario: Old link

- **WHEN** the viewer is opened with `?model=elmstead@rear-extension`
- **THEN** `rear-extension` is checked and drawn, and the URL becomes `model=elmstead&revisions=rear-extension`

#### Scenario: Old link to a nested revision

- **WHEN** the viewer is opened with `?model=elmstead@rear-extension@roof-terrace`
- **THEN** `rear-extension` then `rear-extension@roof-terrace` are checked

#### Scenario: Unbuilt name

- **WHEN** `?revisions=` names a revision that is not in `out/`
- **THEN** it is left out and the status line says it is not built

### Requirement: Nested revisions check their parents

Checking a nested revision SHALL also check each revision above it that is not checked, placing them
before it in the stack. Unchecking a revision SHALL uncheck every revision nested beneath it. A parent
that is not built has no checkbox, and its built nested revisions SHALL be disabled until it is built.

#### Scenario: Check a nested revision

- **WHEN** nothing is checked and the user checks `roof-terrace` under `rear-extension`
- **THEN** `rear-extension` and `roof-terrace` are checked, in that order

#### Scenario: Uncheck a parent

- **WHEN** `rear-extension` and `roof-terrace` are checked and the user unchecks `rear-extension`
- **THEN** neither is checked

#### Scenario: Parent not built

- **WHEN** `out/` holds `elmstead@rear-extension@roof-terrace` but not `elmstead@rear-extension`
- **THEN** the `roof-terrace` row is disabled

### Requirement: Stepping through the stack

Arrow Right SHALL apply the next revision of the stack, in checked order, and Arrow Left SHALL lift
the last one applied. Step 0 SHALL draw Existing alone. The number applied SHALL be in the URL as
`?step=`, omitted when every checked revision is applied. Checking a revision SHALL apply it and
everything before it; unchecking one SHALL lower the step by one when it was within the applied
part. Neither key SHALL wrap, and both SHALL do nothing when no revision is checked. The keys SHALL be
ignored where the storey shortcut is, and SHALL leave a focused form control its own arrow keys.

#### Scenario: Step forward

- **WHEN** `porch` then `rear-extension` are checked, `?step=0` is set, and the user presses Arrow Right
- **THEN** `porch` is applied, Existing is drawn with it, and the URL has `step=1`

#### Scenario: Step back

- **WHEN** both are applied and the user presses Arrow Left
- **THEN** `rear-extension` is lifted and the URL has `step=1`

#### Scenario: Last step

- **WHEN** both are applied and the user presses Arrow Right
- **THEN** nothing changes, and the URL has no `step`

#### Scenario: Nothing checked

- **WHEN** no revision is checked and the user presses Arrow Right
- **THEN** nothing changes

#### Scenario: Checked rows show what is applied

- **WHEN** `porch` and `rear-extension` are checked and only `porch` is applied
- **THEN** both rows are checked and `rear-extension`'s is marked as not applied

#### Scenario: Shared link

- **WHEN** the viewer is opened with `?revisions=porch,rear-extension&step=1`
- **THEN** only `porch` is applied

### Requirement: The composed stack drives the drawing

The plan drawing, labels, hover identification, Diff and the changes panel SHALL read the stack's
composed building (Existing with the applied revisions' diffs applied, see _A revision's diff is a
patch_), not any one revision's. The ground level, the horizon field and the constraint labels SHALL
be those of the last applied revision, or of Existing at step 0.

#### Scenario: Plan follows the stack

- **WHEN** `rear-extension` is applied and adds a room
- **THEN** the plan overlay lists that room

#### Scenario: Last applied revision's ground

- **WHEN** the last applied revision has a different `groundLevel` from Existing
- **THEN** the grid lies at that revision's ground level

## MODIFIED Requirements

### Requirement: Revision tree

Beneath the model picker the viewer SHALL show the shown model's states as a tree: an Existing row
with the model's built top-level revisions as child rows, or no children when it has none. Each revision
row SHALL have a checkbox; Existing SHALL be shown as selected while none is checked. Model and revision
names SHALL be rendered as text. A model whose base is not built SHALL have its Existing row disabled.

#### Scenario: Model with revisions

- **WHEN** the viewer shows `elmstead` and `out/` holds `elmstead@rear-extension.ifc`
- **THEN** the tree shows `Existing` selected with `rear-extension` beneath it, unchecked

#### Scenario: Only a revision built

- **WHEN** `out/` holds `elmstead@rear-extension.ifc` but no `elmstead.ifc`
- **THEN** the tree shows `Existing` disabled, with `rear-extension` beneath it checked

### Requirement: Revision tree selection

Checking a revision row SHALL add it to the stack, and unchecking it SHALL take it out, switching
in place without moving the camera, as _Revision stack in the URL_ and _Nested revisions check their
parents_ say. Choosing Existing SHALL uncheck every revision, and SHALL be disabled when the base is
not built. A revision row SHALL be disabled when that revision is not built. A model with no
revisions SHALL show Existing alone, with no revision rows. Choosing a model SHALL clear the stack.

#### Scenario: Choosing a revision

- **WHEN** the viewer shows `elmstead` and the user checks the `rear-extension` row
- **THEN** the revision is drawn and the URL's `revisions` parameter is `rear-extension`

#### Scenario: Back to the existing building

- **WHEN** revisions are checked and the user chooses the `Existing` row
- **THEN** every revision is unchecked and the base model is drawn

#### Scenario: No revisions

- **WHEN** the shown model has no revisions in `out/`
- **THEN** the tree shows the Existing row alone, with no children

#### Scenario: Base not built

- **WHEN** only revisions of the shown model have been built
- **THEN** its Existing row is disabled and the first revision is checked

#### Scenario: Choosing a nested revision

- **WHEN** the viewer shows `elmstead@rear-extension` and the user checks the `roof-terrace` row beneath it
- **THEN** the nested revision is drawn on top of `rear-extension`, the camera has not moved, and the URL's `revisions` parameter is `rear-extension,rear-extension@roof-terrace`

#### Scenario: Another model

- **WHEN** revisions are checked and the user chooses another model in the picker
- **THEN** the stack is cleared and the URL has no `revisions`

### Requirement: Revision tree shows the selection

Opening a URL with `?revisions=` SHALL check those rows, with every row above each of them
expanded. The tree SHALL expand the rows above a revision when it is checked.

#### Scenario: Shared link

- **WHEN** the viewer is opened with `?model=elmstead&revisions=rear-extension`
- **THEN** the tree expands, checks `rear-extension`, and the revision is drawn

#### Scenario: Selection changes

- **WHEN** the user checks a revision or steps the stack while the tree is collapsed
- **THEN** the tree expands and the checked revision's row is shown

#### Scenario: Shared link to a nested revision

- **WHEN** the viewer is opened with `?model=elmstead&revisions=rear-extension,rear-extension@roof-terrace`
- **THEN** `Existing` and `rear-extension` are expanded, both rows are checked, and the stack is drawn

### Requirement: Revision keyboard shortcut

Arrow Right and Arrow Left SHALL step through the stack of checked revisions, as _Stepping through
the stack_ says. The tooltips of the Existing row when there are revisions, and of the revision
rows, SHALL name the keys.

#### Scenario: Step to a revision

- **WHEN** `rear-extension` is checked, step is 0, and the user presses Arrow Right
- **THEN** `rear-extension` is applied and the camera has not moved

#### Scenario: Step back

- **WHEN** one revision is applied and the user presses Arrow Left
- **THEN** the existing building is drawn

#### Scenario: No wrap

- **WHEN** every checked revision is applied and the user presses Arrow Right
- **THEN** nothing changes

#### Scenario: Existing not built

- **WHEN** the base is not built, the first checked revision is applied, and the user presses Arrow Left
- **THEN** nothing changes, as Existing cannot be drawn alone

#### Scenario: Into a nested revision

- **WHEN** `rear-extension` and then `rear-extension@roof-terrace` are checked, only `rear-extension` is applied, and the user presses Arrow Right
- **THEN** `roof-terrace` is applied on top of it

#### Scenario: Out of a nested revision

- **WHEN** `porch`, `porch@bench` and `rear-extension` are checked in that order, all applied, and the user presses Arrow Left
- **THEN** `rear-extension` is lifted and `bench` is still applied

#### Scenario: Unbuilt parent skipped

- **WHEN** `out/` holds `elmstead` and `elmstead@rear-extension@roof-terrace` but not `elmstead@rear-extension`
- **THEN** `roof-terrace` cannot be checked, so Arrow Right does nothing

#### Scenario: Nothing checked

- **WHEN** no revision is checked and the user presses an arrow key
- **THEN** nothing changes
