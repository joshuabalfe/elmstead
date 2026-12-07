/** Attic rooms, outlined along the faces of the walls around them (./layout.ts). */
import { add, pt, sub, type Room } from "../../../src/backend/model/index.js";
import { frontT } from "../shared.js";
import { endIn, partyIn, stairArrivalX } from "../first/walls.js";
import {
  rearPlateIn,
  kneeFrontX,
  kneeRearX,
  kneeT,
  landingFrontFaceX,
  landingFrontX,
  landingLeftFaceY,
  landingLeftY,
  landingRightFaceY,
  landingRightY,
  roomsWallFaceX,
  roomsWallX,
  showerRearX,
  showerRightFaceY,
  showerRightY,
  smallRoomRightFaceY,
  smallRoomRightY,
  wellRightFaceY,
  wellRightY,
} from "./layout.js";

const kneeFrontIn = add(kneeFrontX, kneeT);
const kneeRearIn = sub(kneeRearX, kneeT);

// Each dormer stands in line with its knee wall, so it opens straight off the room inside.

export const rooms: Room[] = [
  {
    id: "room-eaves-front-attic",
    name: "Front eaves",
    // Behind the front knee wall and the front dormer's front wall.
    outline: [pt(frontT, endIn), pt(kneeFrontX, endIn), pt(kneeFrontX, partyIn), pt(frontT, partyIn)],
  },
  {
    id: "room-eaves-rear-attic",
    name: "Rear eaves",
    // Out to the short wall along the rear that carries the wall plate.
    outline: [
      pt(kneeRearX, endIn),
      pt(rearPlateIn, endIn),
      pt(rearPlateIn, wellRightFaceY),
      pt(kneeRearX, wellRightFaceY),
    ],
  },
  {
    id: "room-attic-front",
    name: "Front attic room",
    // L-shaped: a passage runs up beside the small room to the door from the landing. Half of the
    // front dormer opens off it.
    outline: [
      pt(kneeFrontIn, endIn),
      pt(roomsWallX, endIn),
      pt(roomsWallX, landingRightY),
      pt(landingFrontFaceX, landingRightY),
      pt(landingFrontFaceX, smallRoomRightY),
      pt(kneeFrontIn, smallRoomRightY),
    ],
  },
  {
    id: "room-attic-small",
    name: "Small attic room",
    // With the other half of the front dormer.
    outline: [
      pt(kneeFrontIn, smallRoomRightFaceY),
      pt(landingFrontX, smallRoomRightFaceY),
      pt(landingFrontX, showerRightY),
      pt(kneeFrontIn, showerRightY),
    ],
  },
  {
    id: "room-attic-rear",
    name: "Rear attic room",
    // With the rear dormer opening off it.
    outline: [
      pt(roomsWallFaceX, endIn),
      pt(kneeRearIn, endIn),
      pt(kneeRearIn, wellRightFaceY),
      pt(roomsWallFaceX, wellRightFaceY),
    ],
  },
  {
    id: "room-shower-attic",
    name: "Attic shower room",
    // L-shaped: it runs on behind the landing to the well's front edge.
    outline: [
      pt(kneeFrontIn, showerRightFaceY),
      pt(landingFrontX, showerRightFaceY),
      pt(landingFrontX, landingLeftFaceY),
      pt(showerRearX, landingLeftFaceY),
      pt(showerRearX, partyIn),
      pt(kneeFrontIn, partyIn),
    ],
  },
  {
    id: "room-landing-attic",
    name: "Attic landing",
    // Open to the stair well along its rear edge.
    outline: [
      pt(landingFrontFaceX, landingRightFaceY),
      pt(roomsWallX, landingRightFaceY),
      pt(roomsWallX, wellRightY),
      pt(stairArrivalX, wellRightY),
      pt(stairArrivalX, landingLeftY),
      pt(landingFrontFaceX, landingLeftY),
    ],
  },
];
