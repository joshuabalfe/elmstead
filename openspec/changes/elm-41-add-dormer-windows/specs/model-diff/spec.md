# Spec Delta

## ADDED Requirements

### Requirement: Roof changes reach their dormers

A dormer whose host plane's roof is changed SHALL be listed as changed, even when the dormer's own
JSON is identical, because it is placed on that plane. A dormer whose window component changed
SHALL be listed as changed, as other openings are.

#### Scenario: Pitch changed

- **WHEN** a revision changes the pitch of the plane a dormer sits on, and leaves the dormer alone
- **THEN** the diff lists the roof and the dormer as changed

#### Scenario: Other roof changed

- **WHEN** a revision changes a roof on another storey
- **THEN** a dormer on an unchanged roof is not listed

#### Scenario: Window component changed

- **WHEN** a revision points a dormer's window at another component
- **THEN** the diff lists the dormer as changed
