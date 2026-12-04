/** Attic rooms, outlined along the faces of the walls around them (./layout.ts). */
import { add, pt, sub, type Room } from "../../../src/backend/model/index.js";
import { coreW, frontT } from "../shared.js";
import { endIn, partyIn, stairArrivalX } from "../first/walls.js";
import {
  dormerCheekT,
  dormerInX,
  frontDormerLeftY,
  frontDormerRightY,
  frontDormerX,
  rearDormerLeftY,
  rearDormerRightY,
  rearDormerX,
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

// Each dormer's bay, inside its cheeks, belongs to the room it opens into.
const frontBayRightY = add(frontDormerRightY, dormerCheekT);
const frontBayLeftY = sub(frontDormerLeftY, dormerCheekT);
const rearBayRightY = add(rearDormerRightY, dormerCheekT);
const rearBayLeftY = sub(rearDormerLeftY, dormerCheekT);

export const rooms: Room[] = [
  {
    id: "room-eaves-front-attic",
    name: "Eaves",
    // Behind the knee walls, either side of the front dormer's bay.
    outline: [
      pt(frontT, endIn),
      pt(kneeFrontX, endIn),
      pt(kneeFrontX, frontDormerRightY),
      pt(frontDormerX, frontDormerRightY),
      pt(frontDormerX, frontDormerLeftY),
      pt(kneeFrontX, frontDormerLeftY),
      pt(kneeFrontX, partyIn),
      pt(frontT, partyIn),
    ],
  },
  {
    id: "room-eaves-rear-attic",
    name: "Eaves",
    // The roof meets the floor at the core's rear edge; there is no rear wall in the attic.
    outline: [
      pt(kneeRearX, endIn),
      pt(coreW, endIn),
      pt(coreW, wellRightFaceY),
      pt(kneeRearX, wellRightFaceY),
      pt(kneeRearX, rearDormerLeftY),
      pt(rearDormerX, rearDormerLeftY),
      pt(rearDormerX, rearDormerRightY),
      pt(kneeRearX, rearDormerRightY),
    ],
  },
  {
    id: "room-attic-front",
    name: "Attic room",
    // L-shaped: a passage runs up beside the small room to the door from the landing. Two thirds of
    // the front dormer's bay open off it.
    outline: [
      pt(kneeFrontIn, endIn),
      pt(roomsWallX, endIn),
      pt(roomsWallX, landingRightY),
      pt(landingFrontFaceX, landingRightY),
      pt(landingFrontFaceX, smallRoomRightY),
      pt(dormerInX.front, smallRoomRightY),
      pt(dormerInX.front, frontBayRightY),
      pt(kneeFrontIn, frontBayRightY),
    ],
  },
  {
    id: "room-attic-small",
    name: "Attic room",
    // With the other third of the front dormer's bay.
    outline: [
      pt(dormerInX.front, smallRoomRightFaceY),
      pt(landingFrontX, smallRoomRightFaceY),
      pt(landingFrontX, showerRightY),
      pt(kneeFrontIn, showerRightY),
      pt(kneeFrontIn, frontBayLeftY),
      pt(dormerInX.front, frontBayLeftY),
    ],
  },
  {
    id: "room-attic-rear",
    name: "Attic room",
    // With the rear dormer's bay.
    outline: [
      pt(roomsWallFaceX, endIn),
      pt(kneeRearIn, endIn),
      pt(kneeRearIn, rearBayRightY),
      pt(dormerInX.rear, rearBayRightY),
      pt(dormerInX.rear, rearBayLeftY),
      pt(kneeRearIn, rearBayLeftY),
      pt(kneeRearIn, wellRightFaceY),
      pt(roomsWallFaceX, wellRightFaceY),
    ],
  },
  {
    id: "room-shower-attic",
    name: "Shower room",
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
    name: "Landing",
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
