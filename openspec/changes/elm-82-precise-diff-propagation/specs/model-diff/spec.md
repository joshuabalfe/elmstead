# Spec Delta

## MODIFIED Requirements

### Requirement: Host wall changes reach their openings

An opening whose host wall is changed SHALL be listed as changed, even when the opening's own JSON
is identical, because its position in space is measured along that wall. A wall whose only change is
its end moving along the wall's own line SHALL NOT make its openings changed, because an opening is
measured from the wall's start and does not move.

#### Scenario: Wall start moved

- **WHEN** a revision replaces `wall-north` with a wall whose start is 500 mm further west, and leaves `window-kitchen` on it alone
- **THEN** the diff lists `wall-north` and `window-kitchen` as changed

#### Scenario: Wall removed

- **WHEN** a revision removes a wall and re-hosts its door on a new wall
- **THEN** the diff lists the wall as removed, the new wall as added and the door as changed

#### Scenario: Wall lengthened

- **WHEN** a revision replaces `wall-rear` with the same wall extended 1 m further along its own line, and leaves `window-bedroom` on it alone
- **THEN** the diff lists `wall-rear` as changed and does not list `window-bedroom`

#### Scenario: Wall shortened

- **WHEN** a revision replaces `wall-rear` with the same wall ending 1 m sooner along its own line, and leaves `window-bedroom` on it alone
- **THEN** the diff lists `wall-rear` as changed and does not list `window-bedroom`

#### Scenario: Wall end turned

- **WHEN** a revision moves a wall's end off the wall's line, and leaves its window alone
- **THEN** the diff lists the wall and the window as changed

#### Scenario: Wall lengthened and thickened

- **WHEN** a revision extends a wall and also thickens it, and leaves its window alone
- **THEN** the diff lists the wall and the window as changed

### Requirement: Host wall changes reach their recesses

A recess whose host wall is changed SHALL be listed as changed, even when the recess's own JSON is
identical, because its position in space is measured along that wall, except when the wall's only
change is its end moving along its own line. A recess that is added,
removed or changed SHALL be listed as such, and SHALL also make its wall changed, because the wall's
body is what changes and the viewer can paint only that.

#### Scenario: Wall thickened

- **WHEN** a revision replaces `wall-end` with a thicker wall and leaves its recess alone
- **THEN** the diff lists `wall-end` and the recess as changed

#### Scenario: Wall lengthened

- **WHEN** a revision extends `wall-end` along its own line and leaves its recess alone
- **THEN** the diff lists `wall-end` as changed and does not list the recess

#### Scenario: Recess widened

- **WHEN** a revision replaces a recess with a wider one on the same wall
- **THEN** the diff lists the recess and the wall as changed

#### Scenario: Recess added

- **WHEN** a revision adds a recess to a wall
- **THEN** the diff lists the recess as added and the wall as changed

### Requirement: Roof changes reach their roof windows

A roof window whose host plane is added, or changed in any field but its outline, SHALL be listed as
changed, even when the roof window's own JSON is identical, because its position in space is measured
in that plane's frame. A change to another plane of the same roof, or to the plane's outline, SHALL NOT
make it changed. A roof window whose component changed SHALL
be listed as changed, as other openings are.

#### Scenario: Pitch changed

- **WHEN** a revision changes the pitch of the plane a roof window sits on, and leaves the roof
  window alone
- **THEN** the diff lists the roof and the roof window as changed

#### Scenario: Other plane of the roof changed

- **WHEN** a revision changes one plane of a roof and leaves a roof window on another of its planes alone
- **THEN** the diff lists the roof as changed and does not list the roof window

#### Scenario: Plane outline changed

- **WHEN** a revision cuts a corner off the plane a roof window sits on, and leaves the roof window alone
- **THEN** the diff lists the roof as changed and does not list the roof window

#### Scenario: Other roof changed

- **WHEN** a revision changes a roof on another storey
- **THEN** a roof window on an unchanged roof is not listed

### Requirement: Roof changes reach their dormers

A dormer whose host plane is added, or changed in any field but its outline, SHALL be listed as changed,
even when the dormer's own JSON is identical, because it is placed in that plane's frame. A change to
another plane of the same roof, or to the plane's outline, SHALL NOT make it changed. A dormer whose window component changed
SHALL be listed as changed, as other openings are.

#### Scenario: Pitch changed

- **WHEN** a revision changes the pitch of the plane a dormer sits on, and leaves the dormer alone
- **THEN** the diff lists the roof and the dormer as changed

#### Scenario: Other plane of the roof changed

- **WHEN** a revision cuts back the rear plane of a roof and leaves a dormer on its front plane alone
- **THEN** the diff lists the roof as changed and does not list the dormer

#### Scenario: Plane outline changed

- **WHEN** a revision cuts a notch from the outline of the plane a dormer sits on, and leaves the dormer alone
- **THEN** the diff lists the roof as changed and does not list the dormer

#### Scenario: Other roof changed

- **WHEN** a revision changes a roof on another storey
- **THEN** a dormer on an unchanged roof is not listed

#### Scenario: Window component changed

- **WHEN** a revision points a dormer's window at another component
- **THEN** the diff lists the dormer as changed

## ADDED Requirements

### Requirement: A changed element's gained and lost parts

For each changed wall, slab, room and roof plane whose only change is its footprint (a wall's start and
end, with its thickness and every other field equal) or its outline, the diff SHALL give the plan region
the revision's element covers and the base's does not (gained), and the region the base's covers and the
revision's does not (lost), as polygons in plan millimetres. An element changed in any other field, or
whose footprint is the same, or that moved to another storey or has a recess added, removed or changed, SHALL have no parts, so it is treated whole. A lost region SHALL exclude what any other element of the same kind on the same storey covers in the revision, and a gained region what any other covered in the base, as a split, replacement or floor that grew into its neighbour is not a loss or a gain. Parts SHALL NOT change the
diff's added, changed and removed lists, its summary or its counts.

#### Scenario: Wall ends sooner

- **WHEN** a revision replaces `wall-rear` with the same wall ending 1 m sooner along its own line
- **THEN** its parts have no gained region and a 1 m long lost region the width of the wall

#### Scenario: Wall extended

- **WHEN** a revision extends a wall 600 mm along its own line
- **THEN** its parts have a 600 mm long gained region and no lost region

#### Scenario: Notch cut from a roof plane

- **WHEN** a revision keeps a roof plane's pitch, eaves and thickness and cuts a notch from its outline
- **THEN** the plane's parts have the notch as a lost region and no gained region

#### Scenario: Moved to another storey

- **WHEN** a revision moves a wall to another storey and also slides its end
- **THEN** the wall has no parts

#### Scenario: Recess changed on the wall

- **WHEN** a revision slides a wall's end and also adds a recess to it
- **THEN** the wall has no parts, so its body is drawn whole

#### Scenario: Wall split in two

- **WHEN** a revision shortens `wall-rear` and adds a new wall exactly over the stretch it gave up
- **THEN** `wall-rear` has no lost region, since the new wall covers it

#### Scenario: Another field changed too

- **WHEN** a revision both moves a wall's end and thickens the wall
- **THEN** the wall has no parts

#### Scenario: Moved to another storey or unchanged footprint

- **WHEN** a revision changes only a wall's covering
- **THEN** the wall has no parts

### Requirement: The diff file gives the parts

`out/<model>@<revision>.diff.json` SHALL give each element's parts by id, in the diff's own order,
under `parts`, with the same determinism as the rest of the file. An element without parts SHALL NOT be
listed. An element whose regions both end up empty because another element replaces what it gained or
lost SHALL be listed with empty regions, so it is drawn plain and its replacement carries the colour.

#### Scenario: Revision build

- **WHEN** `npm run build` succeeds on a revision that shortens a wall
- **THEN** the diff file's `parts` lists the wall's id with its lost region
