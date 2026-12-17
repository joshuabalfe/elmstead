## ADDED Requirements

### Requirement: Revisions are drawn as a stack of layers

The viewer SHALL draw the checked revisions as a stack applied in the order they were checked, each
as a patch (see _A revision's diff is a patch_) on Existing. Each element SHALL be drawn once, from the
last applied revision that adds or changes it, from Existing when no applied revision lists it, and
not at all when the last applied revision to list it removes it. A wall or roof SHALL be drawn from the
last applied revision that changes any opening in it (see _A patch names the hosts of changed
openings_). With one top-level revision checked, the picture SHALL be that revision's own, and with none, Existing's.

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

#### Scenario: Door added to an unchanged wall

- **WHEN** a checked revision adds `door-rear` to `wall-rear`, whose own value it does not change
- **THEN** `wall-rear` is drawn from that revision, with the door's cut-out, and not from Existing

#### Scenario: One revision checked

- **WHEN** only `rear-extension` is checked
- **THEN** the picture matches `rear-extension` shown alone

#### Scenario: Snapshot of one revision

- **WHEN** a 3D snapshot is taken of `?model=elmstead@rear-extension`
- **THEN** the picture is the same as before revisions could be stacked

#### Scenario: Camera stays put

- **WHEN** a revision is checked or unchecked
- **THEN** the camera, projection and framing are exactly as they were, and no frame shows a partly applied stack

### Requirement: Derived items follow their owner

A stair's segments and a roof's planes SHALL be drawn from the same revision as their stair or roof. The
ground surface and the horizon field, which belong to no element, SHALL be drawn from the last
applied revision, or from Existing at step 0.

#### Scenario: Changed stair

- **WHEN** a checked revision changes `stair-main`
- **THEN** its segments are drawn from that revision and Existing's segments are not

#### Scenario: Removed roof

- **WHEN** a checked revision removes `roof-main`
- **THEN** none of its planes is drawn

#### Scenario: Extension ground

- **WHEN** a checked revision enlarges the footprint
- **THEN** the ground is drawn with the revision's cut-out, not Existing's

### Requirement: Floor changes keep the layers

Showing or hiding storeys, and the furnishings and ground switches, SHALL change only which storeys'
items are drawn. An item a layer does not win SHALL stay hidden.

#### Scenario: Another floor

- **WHEN** `rear-extension` is applied and the user shows the first floor and then the ground floor again
- **THEN** each element is still drawn once, from the layer that wins it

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
the tree rows checked.

#### Scenario: Checking appends

- **WHEN** the user checks `rear-extension`, then `porch`
- **THEN** the URL has `model=elmstead` and `revisions=rear-extension,porch`

#### Scenario: Shared link

- **WHEN** the viewer is opened with `?model=elmstead&revisions=porch,rear-extension`
- **THEN** both rows are checked, `porch` is applied first, and `rear-extension` wins any clash

### Requirement: Old revision links and unbuilt names

`?model=<model>@<revision>` with no `?revisions=` SHALL open as that revision checked (for a nested
revision, its parents first), and the viewer SHALL write the new form back. A name in `?revisions=`
that is not built SHALL be left out together with every revision nested beneath it, and the status
line SHALL say so.

#### Scenario: Old link

- **WHEN** the viewer is opened with `?model=elmstead@rear-extension`
- **THEN** `rear-extension` is checked and drawn, and the URL becomes `model=elmstead&revisions=rear-extension`

#### Scenario: Old link to a nested revision

- **WHEN** the viewer is opened with `?model=elmstead@rear-extension@roof-terrace`
- **THEN** `rear-extension` then `rear-extension@roof-terrace` are checked

#### Scenario: Unbuilt name

- **WHEN** `?revisions=` names a revision that is not in `out/`, and another nested beneath it
- **THEN** both are left out and the status line says the first is not built

### Requirement: Nested revisions check their parents

Checking a nested revision SHALL also check each revision above it that is not checked, placing them
before it in the stack. Unchecking a revision SHALL uncheck every revision nested beneath it. A built
revision whose parent is not built SHALL be disabled.

#### Scenario: Check a nested revision

- **WHEN** nothing is checked and the user checks `roof-terrace` under `rear-extension`
- **THEN** `rear-extension` and `roof-terrace` are checked, in that order

#### Scenario: Uncheck a parent

- **WHEN** `rear-extension` and `roof-terrace` are checked and the user unchecks `rear-extension`
- **THEN** neither is checked

#### Scenario: Parent not built

- **WHEN** `out/` holds `elmstead@rear-extension@roof-terrace` but not `elmstead@rear-extension`
- **THEN** the `roof-terrace` row is disabled

### Requirement: A stack needs Existing built

When Existing is not built the viewer SHALL show one revision whole, as it did before stacking: the
revision rows act as radio buttons, nothing is stepped, and the status line says to build the base.

#### Scenario: Only revisions built

- **WHEN** `out/` holds `elmstead@a` and `elmstead@b` but no `elmstead.ifc`, and `a` is shown
- **THEN** checking `b` shows `b` alone and unchecks `a`, and the status line says to build `elmstead`

### Requirement: Stepping through the stack

Arrow Right SHALL apply the next revision of the stack, in checked order, and Arrow Left SHALL lift
the last one applied. Step 0 SHALL draw Existing alone. Neither key SHALL wrap, and both SHALL do
nothing when no revision is checked. The keys SHALL be ignored where the storey shortcut is, and SHALL
leave a focused form control its own arrow keys.

#### Scenario: Step forward

- **WHEN** `porch` then `rear-extension` are checked, step is 0, and the user presses Arrow Right
- **THEN** `porch` is applied and Existing is drawn with it

#### Scenario: Step back

- **WHEN** both are applied and the user presses Arrow Left
- **THEN** `rear-extension` is lifted

#### Scenario: Last step

- **WHEN** both are applied and the user presses Arrow Right
- **THEN** nothing changes

#### Scenario: Nothing checked

- **WHEN** no revision is checked and the user presses Arrow Right
- **THEN** nothing changes

#### Scenario: Checked rows show what is applied

- **WHEN** `porch` and `rear-extension` are checked and only `porch` is applied
- **THEN** both rows are checked and `rear-extension`'s is marked as not applied

### Requirement: The step in the URL

The number of applied revisions SHALL be in the URL as `?step=`, omitted when every checked
revision is applied. Checking a revision SHALL apply it and everything before it. Unchecking a revision
SHALL lower the step by the number of removed revisions that were applied, the revision's nested
revisions included.

#### Scenario: Step written

- **WHEN** two revisions are checked and the user lifts one
- **THEN** the URL has `step=1`

#### Scenario: Shared link

- **WHEN** the viewer is opened with `?revisions=porch,rear-extension&step=1`
- **THEN** only `porch` is applied

#### Scenario: Unchecking a parent

- **WHEN** `a`, `a@b` and `c` are checked and all applied, and the user unchecks `a`
- **THEN** only `c` is checked, and the step is 1

### Requirement: The composed stack drives the drawing

The plan drawing, labels, hover identification, Diff and the changes panel SHALL read the stack's
composed building (Existing with the applied revisions' diffs applied, see _A revision's diff is a
patch_), not any one revision's. The ground level and the constraint labels SHALL be those of the
last applied revision, or of Existing at step 0.

#### Scenario: Plan follows the stack

- **WHEN** `rear-extension` is applied and adds a room
- **THEN** the plan overlay lists that room

#### Scenario: Last applied revision's ground

- **WHEN** the last applied revision has a different `groundLevel` from Existing
- **THEN** the grid lies at that revision's ground level

### Requirement: Diff on a stack

In Diff mode, with more than one revision applied as layers, the viewer SHALL colour the changes of every
applied revision, as _Diff colours_ says, each drawn by the layer that owns the element, and the changes
panel SHALL list them all, compared with Existing. A nested revision SHALL be compared with Existing too,
not with its parent, shown alone or not, so what its parents change is coloured with its own changes.
Removed-element ghosts are drawn from Existing, as a second copy of it.

#### Scenario: One revision

- **WHEN** Diff mode is on and only `rear-extension` is checked
- **THEN** the picture and the changes panel are what they were before stacking

#### Scenario: Two revisions

- **WHEN** Diff mode is on and `bedroom` and `bath` are applied, in that order, each changing a window
- **THEN** both windows are coloured as changed, and the panel lists both

#### Scenario: Earlier revision's change

- **WHEN** Diff mode is on and `kitchen` is applied under `living`
- **THEN** what `kitchen` adds or changes is coloured, though `living` is the revision drawn whole

#### Scenario: Nested revision alone

- **WHEN** Diff mode is on and only `rear-extension@roof-terrace` is applied, with its parent
- **THEN** what `rear-extension` and `roof-terrace` change are both coloured, against Existing

#### Scenario: Removed on a stack

- **WHEN** Diff mode is on, two revisions are applied and one removes `wall-rear-kitchen`
- **THEN** the panel lists the wall as removed and it is drawn whole as a see-through ghost, from a second copy of Existing

#### Scenario: Step 0

- **WHEN** Diff mode is on and step is 0
- **THEN** Existing is drawn without colours, as Diff does for Existing today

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

Checking a revision row's checkbox SHALL add it to the stack, and unchecking it SHALL take it out;
choosing its name SHALL show it alone, as if every other were unchecked. Either switches
in place without moving the camera, as _Revision stack in the URL_ and _Nested revisions check their
parents_ say. Choosing Existing SHALL uncheck every revision, and SHALL be disabled when the base is
not built. A revision row SHALL be disabled when that revision is not built. A model with no
revisions SHALL show Existing alone, with no revision rows. Choosing a model SHALL clear the stack.

#### Scenario: Choosing a revision

- **WHEN** the viewer shows `elmstead` and the user checks the `rear-extension` row
- **THEN** the revision is drawn and the URL's `revisions` parameter is `rear-extension`

#### Scenario: Choosing a revision's name

- **WHEN** `rear-extension` and `porch` are checked and the user chooses the `rear-extension` row's name
- **THEN** `rear-extension` alone is checked and drawn, and the URL's `revisions` parameter is `rear-extension`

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

- **WHEN** the tree is collapsed and the user applies a checked revision with the arrow keys
- **THEN** the tree expands and that revision's row is shown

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
