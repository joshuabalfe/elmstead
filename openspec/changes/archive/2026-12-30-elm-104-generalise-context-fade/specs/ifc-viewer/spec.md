# Spec Delta

## ADDED Requirements

### Requirement: Each fading model's lines follow its own fade

In the Drawing styles and `blueprint`, the lines of a fading context model SHALL fade along that model's own fade line, for up to
four different fade lines in one shown model. Models whose fades are equal share one. A fifth different line SHALL share the fourth's.

#### Scenario: Two fades

- **WHEN** a model has two context references whose fades run along different lines
- **THEN** each one's outline and edge lines fade out where its own fill does, and none is left at its far end

#### Scenario: One fade

- **WHEN** every fading reference has the same fade line
- **THEN** the picture is as it was before several lines were supported
