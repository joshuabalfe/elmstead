# Spec Delta

## ADDED Requirements

### Requirement: Arched heads leave room for glass

An arched window's head SHALL leave room for glass: above the head frame and the top glazing bar, the
arc SHALL rise high enough that the top row's panes, clipped to the arc, have positive area. The
opening SHALL fit its wall by its total height to the apex, as a square-headed window does.

#### Scenario: The head leaves glass

- **WHEN** an arched window's top row has panes of positive area under the arc
- **THEN** the glass check passes for the window

#### Scenario: The head is too shallow for glass

- **WHEN** an arched window's rise is so small that the head frame and the top bar leave no glass in the top row
- **THEN** the check reports an error naming the window, as it does for a square window whose bars leave no glass

#### Scenario: The opening fits its wall by the apex

- **WHEN** an arched window's sill height plus its total height exceeds its wall's height
- **THEN** the opening-fit check reports the window, using the height to the apex
