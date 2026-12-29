## ADDED Requirements

### Requirement: View changes redo only what they affect

A view change (Diff, a changes-panel category, Transparency, Furniture, Ground or Context)
SHALL redo only the work that depends on it, and SHALL draw the same picture, pixel for pixel, as a fresh
load of the URL it leaves. Turning a switch off and back on SHALL link no shader program and fetch no file
that turning it on the first time did not. A rebuild of a shown model SHALL still refresh everything that
depends on it, its constraints and its Diff included.

#### Scenario: Switch and back

- **WHEN** the user turns Diff, Transparency or Furniture on and then off on a revision
- **THEN** each picture matches a fresh load of the URL the viewer then shows

#### Scenario: Context and back

- **WHEN** the user turns Context off and then on on a model with a context model
- **THEN** each picture matches a fresh load of the URL the viewer then shows

#### Scenario: Transparency leaves the plan drawing

- **WHEN** the user turns Transparency on in the plan style
- **THEN** the plan drawing, the constraints and the diff are not rebuilt or refetched, and the drawing is faded

#### Scenario: No program relinked

- **WHEN** the user turns Diff on, off and on again
- **THEN** the second time links no shader program

#### Scenario: A rebuild refreshes the constraints

- **WHEN** a shown model's constraints change and it is rebuilt
- **THEN** the constraint labels show the new constraints, though a toggle before the rebuild fetched none
