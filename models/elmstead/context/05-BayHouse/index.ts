/**
 * No 5 - Bay House: the house after No 4 on Elmstead's terrace, as a model of its own that Elmstead refers to as grey
 * context. It starts as a copy of No 4 (owner), with these differences, all the owner's:
 * - flat-roofed box dormers like Sevenoaks's, not No 4's gabled ones, except that the rear one starts at the rear of the house, not set back
 *   up the slope, and has much smaller windows (owner);
 * - its rear extension is a flat-roofed room 3.5 m wide and 6 m deep, not No 4's sloped 3.5 x 2.5 m: straight walls from the basement
 *   up to a flat roof 200 mm higher than the bottom of Sevenoaks's kind of dormer, which this house's smaller windows allow (owner's photo).
 *
 * INDICATIVE, NOT MEASURED: every guess listed for No 4 (../04/index.ts) carries over, and also:
 * - the room's door and landing window are No 4's, and its walls are as thick as Elmstead's extension's; it has two small tall side windows (owner's photo)
 *   in the wall facing No 4, 450 x 1000 mm, near the house end, with their heights read off the photo;
 * - the 3.5 x 6 m is the extension's outside; it is against the party wall with the next house;
 * - the garden wall on the far side, with No 6, is as high and thick as the rear wall (owner), not a thin fence;
 * - the patio is only beside the extension, and the lawn joins the extension's rear face.
 *
 * Its origin is its outside south-west corner, on the party wall's outer face with No 4, so Elmstead places it one
 * frontage past No 4's origin: (0, 8425 + 3 x 7425).
 */
import { terraceHouse } from "../picton-road-terrace.js";

export default terraceHouse({
  slug: "bay-house",
  name: "No 5 - Bay House",
  extension: { kind: "split", roof: "flat", depth: 6000, width: 3500, sideWindows: true },
  dormers: { kind: "box", rearFlush: true },
  garden: {
    rearWallHeight: 4500,
    // The garden wall between this house and No 6 is the same height and thickness as the rear wall (owner).
    sideWallLikeRear: true,
    shed: { length: 3500, width: 2500, clearance: 2000, towardsPrevious: 1000, rotated: true },
  },
  basementRear: {},
});
