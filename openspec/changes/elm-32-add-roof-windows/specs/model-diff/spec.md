## ADDED Requirements

### Requirement: Roof changes reach their roof windows

A roof window whose host plane's roof is changed SHALL be listed as changed, even when the roof
window's own JSON is identical, because its position in space is measured on that plane. A roof
window whose component changed SHALL be listed as changed, as other openings are.

#### Scenario: Pitch changed

- **WHEN** a revision changes the pitch of the plane a roof window sits on, and leaves the roof
  window alone
- **THEN** the diff lists the roof and the roof window as changed

#### Scenario: Other roof changed

- **WHEN** a revision changes a roof on another storey
- **THEN** a roof window on an unchanged roof is not listed
