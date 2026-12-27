# Design

## Decisions

The owner's decisions (27 December 2026):

- **Nested** under Garage - Simple, so its diff shows only the roof and the walls under it.
- **Pitches**: the steep slope is 30°. 45° was tried first and rejected as too steep, and the
  owner chose to keep the ridge at 25% and raise the gutter. The shallow slope is 15°.
- **Ridge** about 25% of the way across from the street, and **parapet** 450 mm above the roof
  surface where they meet.
- **Street wall 450 mm thick.** The boundary's 350 mm was not thick enough to act as the
  parapet. The outer face stays on the boundary. The inner face, with the gutter, `room-garage` and
  `slab-garage-floor`, moves 100 mm into the garage.
- **Low edge** as the parent's: the roof's top at the party line is level with No 2's rear
  boundary wall.

Provisional calls of mine:

- **Where 25% is measured.** It is measured at the middle of the garage, from the street wall's
  outer face to the party line, giving ridge y ≈ 2776.
- **The gutter follows the taper.** The steep plane's eaves run along the street wall's inner
  face, so the parapet is 450 mm all along. As a result, the ridge, where the two planes meet, is
  out of square by about 180 mm over 5 m and falls about 45 mm from the lawn end to the rear wall.
  The alternative was a square, level ridge, but then the parapet would vary by about 270 mm along
  the street. That was rejected because the parapet is what the owner specified.
- **Thickness.** Both planes are 150 mm thick, square to their slopes, as the flat roof was.
  - Their undersides meet at the ridge, which `checkRoofs` requires.
  - Their tops step by about 18 mm, which a ridge capping covers.
  - At 15° the shallow plane is 155 mm deep measured plumb, so its eaves drop to 3344. That keeps
    its top at 3499.3, within 1 mm of No 2's 3500 and never above it.
  - The party wall comes down to 3344 with it.
- **The gables.** The front and rear walls' tops follow the lower of the two undersides at both
  faces.
  - The profile points are at each end and at the ridge over each face, rounded down.
  - Each face's underside is concave (the minimum of two planes), so the straight segments between
    those points stay under it.
- **The street wall stays level.** Its top is the gutter's plumb top plus 450 mm, rounded up. It
  cannot take a profile anyway, because its length is not a whole millimetre (elm-90).

## As built

- Gutter underside: 4032, with the roof top there at 4205.
- Street wall: 450 thick and 4656 high.
- Ridge: y 2684 at the lawn end and 2866 at the rear wall. Its underside is 4882 at the lawn end
  and 4837 at the rear.
- Shallow eaves: 3344.

The gutter clears the 2800 door head by about 1.2 m.
