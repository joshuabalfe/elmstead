/** Attic rooms, outlined along the faces of the walls around them (./layout.ts). */
import { add, pt, rectRoom, sub, type Room } from "../../../src/backend/model/index.js";
import { coreW, frontT } from "../shared.js";
import { endIn, partyIn, stairArrivalX } from "../first/walls.js";
import {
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

export const rooms: Room[] = [
  rectRoom("room-eaves-front-attic", "Eaves", { west: frontT, east: kneeFrontX, south: endIn, north: partyIn }),
  // The roof meets the floor at the core's rear edge; there is no rear wall in the attic.
  rectRoom("room-eaves-rear-attic", "Eaves", { west: kneeRearX, east: coreW, south: endIn, north: wellRightFaceY }),
  {
    id: "room-attic-front",
    name: "Attic room",
    // L-shaped: a passage runs up beside the small room to the door from the landing.
    outline: [
      pt(kneeFrontIn, endIn),
      pt(roomsWallX, endIn),
      pt(roomsWallX, landingRightY),
      pt(landingFrontFaceX, landingRightY),
      pt(landingFrontFaceX, smallRoomRightY),
      pt(kneeFrontIn, smallRoomRightY),
    ],
  },
  rectRoom("room-attic-small", "Attic room", {
    west: kneeFrontIn,
    east: landingFrontX,
    south: smallRoomRightFaceY,
    north: showerRightY,
  }),
  rectRoom("room-attic-rear", "Attic room", {
    west: roomsWallFaceX,
    east: kneeRearIn,
    south: endIn,
    north: wellRightFaceY,
  }),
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
