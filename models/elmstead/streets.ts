/**
 * Elmstead's streets, named on their carriageways: Picton Road along the front terrace, Culver Park
 * along the houses behind, and Trafalgar Road along the end wall. Each run is long enough for the
 * big name (the length of the terrace in front, or Trafalgar Terrace's middle run), centred in the
 * carriageway and as wide as its kerbs; Trafalgar Road bends at Elmstead's rear corner and follows
 * the garden's taper as the terrace does. The geometry comes from the context measurements (see
 * ../context/street-pavement.ts and the terraces).
 */
import { add, div, mm, pt, street, sub, type Street } from "../../src/backend/model/index.js";
import { roadWidth as culverRoadWidth } from "./context/culver-opposite.js";
import { roadWidth as pictonRoadWidth } from "./context/picton-opposite.js";
import { backKerbX, kerbX, sideWidth, terraceEndY } from "./context/street-pavement.js";
import { houseDepth } from "./context/picton-road-terrace.js";
import {
  middle as trafalgarMiddle,
  pavementWidth as trafalgarPavementWidth,
  roadWidth as trafalgarRoadWidth,
} from "./context/trafalgar-terrace.js";
import { gardenOuterX, gardenTaper } from "./garden.js";
import { coreW } from "./shared.js";

/** The carriageway widths are plain numbers in the context modules; make them authored lengths here. */
const pictonWidth = mm(pictonRoadWidth);
const culverWidth = mm(culverRoadWidth);
/** Picton Road: kerb to kerb across the road in front of the terrace, along Elmstead's frontage. */
const pictonX = sub(kerbX, div(pictonWidth, 2));
/** Culver Park: kerb to kerb along the houses behind the garden, along Elmstead's plot. */
const culverX = add(backKerbX, div(culverWidth, 2));
/** Trafalgar Road: the carriageway between Elmstead's end pavement and the terrace's front pavement. */
const trafalgarWidth = sub(sub(mm(trafalgarRoadWidth), sideWidth), mm(trafalgarPavementWidth));
const trafalgarY = sub(mm(0), add(sideWidth, div(trafalgarWidth, 2)));
/** Past Elmstead's rear corner the road follows the garden's taper, as the terrace and boundary do. */
const trafalgarShift = (x: number) =>
  Math.round(((x - Number(coreW)) * Number(gardenTaper)) / (Number(gardenOuterX) - Number(coreW)));

/** Picton Road's run reaches the end of the placeholder No 6 frontage, long enough for the full-size name. */
const pictonRunEnd = add(terraceEndY, houseDepth);

export const elmsteadStreets: Street[] = [
  street("street-picton-road", "Picton Road", pt(pictonX, mm(0)), pt(pictonX, pictonRunEnd), pictonWidth),
  street("street-culver-park", "Culver Park", pt(culverX, mm(0)), pt(culverX, terraceEndY), culverWidth),
  street(
    "street-trafalgar-road",
    "Trafalgar Road",
    pt(mm(trafalgarMiddle.from), trafalgarY),
    pt(mm(trafalgarMiddle.to), add(trafalgarY, mm(trafalgarShift(trafalgarMiddle.to)))),
    trafalgarWidth,
    pt(coreW, trafalgarY),
  ),
];
