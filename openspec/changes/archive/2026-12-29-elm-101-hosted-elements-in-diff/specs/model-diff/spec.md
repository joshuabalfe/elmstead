## ADDED Requirements

### Requirement: Every kind records its host

The element-kind table SHALL give every kind either no host, or a host (a wall or a roof plane, by id)
and how the element enters the host's drawn geometry: cut from it, part of its body, or drawn on its own.
The diff and the patch SHALL read hosts only from it. The hosts SHALL be:

| Kind        | Host           | Enters the host's geometry |
| ----------- | -------------- | -------------------------- |
| door        | its wall       | cut from it                |
| window      | its wall       | cut from it                |
| recess      | its wall       | part of its body           |
| canopy      | its wall       | drawn on its own           |
| surround    | its wall       | drawn on its own           |
| roof window | its roof plane | cut from its roof          |
| dormer      | its roof plane | cut from its roof          |
| every other | none           |                            |

#### Scenario: Every kind decides

- **WHEN** a kind is added to the element-kind table without saying whether it has a host
- **THEN** the typecheck fails

### Requirement: Hosted elements follow their host

A hosted element SHALL be listed as changed, even when its own JSON is identical, when its host moves,
because its position in space is measured on that host. A wall moves its hosted elements when it is
changed, except when its only change is its end moving along its own line, as they are measured from its
start. A roof plane moves them when it is added, or changed in any field but its outline, as they are
placed in its frame (eaves, eaves height, pitch, thickness); a change to another plane of the same roof,
or to the plane's outline, SHALL NOT move them.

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

#### Scenario: Wall with a canopy and a surround moved

- **WHEN** a revision moves a wall's start, and leaves the canopy and the surround on it alone
- **THEN** the diff lists the wall, the canopy and the surround as changed

#### Scenario: Wall with a canopy lengthened

- **WHEN** a revision extends a wall along its own line, and leaves the canopy and the surround on it alone
- **THEN** the diff lists the wall as changed and does not list the canopy or the surround

#### Scenario: Canopy changed

- **WHEN** a revision makes a canopy deeper and leaves its wall alone
- **THEN** the diff lists the canopy as changed and does not list the wall

#### Scenario: Pitch changed

- **WHEN** a revision changes the pitch of the plane a roof window or dormer sits on, and leaves it alone
- **THEN** the diff lists the roof and the roof window or dormer as changed

#### Scenario: Other plane of the roof changed

- **WHEN** a revision changes one plane of a roof and leaves a roof window or dormer on another of its planes alone
- **THEN** the diff lists the roof as changed and does not list the roof window or dormer

#### Scenario: Plane outline changed

- **WHEN** a revision cuts a corner off the plane a roof window or dormer sits on, and leaves it alone
- **THEN** the diff lists the roof as changed and does not list the roof window or dormer

#### Scenario: Other roof changed

- **WHEN** a revision changes a roof on another storey
- **THEN** a roof window or dormer on an unchanged roof is not listed

#### Scenario: Wall thickened under a recess

- **WHEN** a revision replaces `wall-end` with a thicker wall and leaves its recess alone
- **THEN** the diff lists `wall-end` and the recess as changed

#### Scenario: Wall lengthened under a recess

- **WHEN** a revision extends `wall-end` along its own line and leaves its recess alone
- **THEN** the diff lists `wall-end` as changed and does not list the recess

### Requirement: A recess changes its wall

A hosted element that is part of its host's body, a recess, SHALL make its host changed too when it is
added, removed or changed, in the model it is in and the model it was in, because the host's body is
what changes and the viewer can paint only that. A host changed only this way SHALL NOT move the other
elements on it.

#### Scenario: Recess widened

- **WHEN** a revision replaces a recess with a wider one on the same wall
- **THEN** the diff lists the recess and the wall as changed, and not the windows or canopies on the wall

#### Scenario: Recess added

- **WHEN** a revision adds a recess to a wall
- **THEN** the diff lists the recess as added and the wall as changed

#### Scenario: Recess moved to another wall

- **WHEN** a revision moves a recess from one wall to another
- **THEN** the diff lists both walls and the recess as changed

### Requirement: A stacked host's picture includes what is cut from it or part of it

When revisions are stacked, an element cut from a host or part of its body SHALL count as part of that
host's picture, so a host whose own value and whose hosted elements come from different revisions is
merged. And a hosted element's host SHALL count as part of the hosted element's picture, as it is placed
on it, so a hosted element whose own value and whose host come from different revisions is merged.

#### Scenario: A recess and a door from different revisions

- **WHEN** one revision adds a recess to `wall-south` and another adds a door to it, and both are stacked
- **THEN** `wall-south` is merged, so it is drawn with both the recess and the door

#### Scenario: A wall moved in one revision and its canopy changed in a later one

- **WHEN** one revision thickens `wall-east` and a later one makes `canopy-east` on it deeper, and both are stacked
- **THEN** `canopy-east` is merged, so it is drawn deeper and on the thickened wall, and `wall-east` is drawn from the first revision

#### Scenario: The last revision holds the hosted element and its host

- **WHEN** one revision makes `canopy-east` deeper and a revision built on it thickens `wall-east`, and both are stacked
- **THEN** `canopy-east` is not merged, and is drawn from the later revision

### Requirement: The window of a dormer follows its component

A dormer whose window component changed SHALL be listed as changed, as an opening whose component
changed is.

#### Scenario: Window component changed

- **WHEN** a revision points a dormer's window at another component
- **THEN** the diff lists the dormer as changed

## MODIFIED Requirements

### Requirement: A patch names the hosts of changed openings

Besides its added, changed and removed lists, a revision's diff SHALL give the set of ids whose
drawn geometry differs. It SHALL hold every listed id, and the host of each element that is cut from its
host or part of its host's body (a door, window, recess, roof window or dormer, see _Hosted elements
follow their host_) that is added, removed or changed: its wall, or the roof of its plane. The host of an
element drawn on its own, such as a canopy or a surround, SHALL NOT be in the set for it. A host that is
not listed SHALL be in this set only, and SHALL NOT appear in the diff's lists, its summary or the changes
panel's counts.

#### Scenario: Door added to an unchanged wall

- **WHEN** a revision adds `door-rear` to `wall-rear`, whose own value is unchanged
- **THEN** `wall-rear` is in the set of ids whose geometry differs, and is not listed as changed

#### Scenario: Window removed

- **WHEN** a revision removes `window-kitchen` from `wall-kitchen`
- **THEN** `wall-kitchen` is in that set

#### Scenario: Roof window added

- **WHEN** a revision adds a roof window to a plane of `roof-main`
- **THEN** `roof-main` is in that set

#### Scenario: Canopy changed

- **WHEN** a revision changes only a canopy
- **THEN** the canopy is in that set and its wall is not

#### Scenario: Counts do not move

- **WHEN** a revision adds one door to an unchanged wall
- **THEN** the diff summary counts one added element and no changed element

## REMOVED Requirements

### Requirement: Host wall changes reach their openings

**Reason**: One of four per-host requirements that each listed their own kinds; canopies and surrounds
were in none of them.

**Migration**: _Hosted elements follow their host_ covers doors and windows, with the same scenarios.

### Requirement: Roof changes reach their roof windows

**Reason**: As above, for roof windows.

**Migration**: _Hosted elements follow their host_ covers roof windows by their plane's frame, and
_Component changes reach their openings_ covers their component.

### Requirement: Roof changes reach their dormers

**Reason**: As above, for dormers.

**Migration**: _Hosted elements follow their host_ covers dormers by their plane's frame, and _The window
of a dormer follows its component_ covers their window component.

### Requirement: Host wall changes reach their recesses

**Reason**: As above, for recesses.

**Migration**: _Hosted elements follow their host_ covers recesses, as elements that are part of their
wall's body.
