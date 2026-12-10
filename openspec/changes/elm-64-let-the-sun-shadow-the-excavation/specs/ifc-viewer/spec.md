# Spec Delta

## MODIFIED Requirements

### Requirement: Sun and shadows

With the sun on, the viewer SHALL light the building from the sun's direction and draw cast
shadows: the building and the ground SHALL receive them and the building SHALL cast them. Lit and
unlit ground SHALL be measurably distinct. The light SHALL warm and dim toward the ends of the arc.
The sun SHALL also bring a shadowless bounce fill, a cool sky above and a warm ground below, so a
surface the sun's shadow covers stays readable instead of falling to ambient alone. Each style
SHALL draw the sun in its own look: `ifc` with full lighting, `plan` and `blueprint`
with their flat fills, and `sketch` with its washes over a real ground shadow. Where the ground is
cut away over a sunken area, the ground's shadow SHALL stop at the cut edge, and the surfaces of
the excavation SHALL take the sun's shadow directly rather than a shadow drawn at the ground
level. With the sun off, every style SHALL draw the picture it draws today.

#### Scenario: Sunlight and shadow

- **WHEN** any style is shown with the sun on
- **THEN** one side of the building is lit and it casts a shadow onto visibly darker ground

#### Scenario: Morning and afternoon light

- **WHEN** the slider is near either end of the arc rather than its middle
- **THEN** the light is warmer and dimmer than at midday

#### Scenario: Shaded interior

- **WHEN** a floor is shown alone with the sun on and the floor above it hidden
- **THEN** its interior is lifted by the bounce fill and is readable rather than almost black

#### Scenario: Every style lit

- **WHEN** the user switches between `ifc`, `plan`, `blueprint` and `sketch` with the sun on
- **THEN** each style draws its own look lit by the sun and a ground shadow where the building
  blocks it; the bounce fill reaches every style, but lifts only the styles that keep their
  lighting (`ifc`, `plan`, `sketch`), so `blueprint`'s flat fills stay unchanged

#### Scenario: Ground cut over a sunken area

- **WHEN** the ground is cut away over a sunken slab and the sun's shadow falls across it
- **THEN** the ground's drawn shadow ends at the cut edge, and the sunken floor and walls are
  shadowed by the sun itself rather than by a shadow drawn at the ground level

#### Scenario: Turning the sun off

- **WHEN** the user turns the Sun switch off in any style
- **THEN** the picture returns exactly to that style's no-sun picture
