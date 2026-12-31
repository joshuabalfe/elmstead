/**
 * Elmstead's streets, named on their carriageways: Picton Road along the front terrace, Culver Park
 * along the houses behind, and Trafalgar Road along the end wall. Each run is one straight stretch
 * beside Elmstead's own frontage, centred in the carriageway and as wide as its kerbs; the geometry
 * comes from the context measurements (see ../context/street-pavement.ts and the terraces).
 */
import { add, div, mm, pt, street, sub, type Street } from "../../src/backend/model/index.js";
import { roadWidth as culverRoadWidth } from "./context/culver-opposite.js";
import { roadWidth as pictonRoadWidth } from "./context/picton-opposite.js";
import { backKerbX, kerbX, sideWidth } from "./context/street-pavement.js";
import {
  pavementWidth as trafalgarPavementWidth,
  roadWidth as trafalgarRoadWidth,
} from "./context/trafalgar-terrace.js";
import { coreD, coreW } from "./shared.js";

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

export const elmsteadStreets: Street[] = [
  street("street-picton-road", "Picton Road", pt(pictonX, mm(0)), pt(pictonX, coreD), pictonWidth),
  street("street-culver-park", "Culver Park", pt(culverX, mm(0)), pt(culverX, coreD), culverWidth),
  street("street-trafalgar-road", "Trafalgar Road", pt(mm(0), trafalgarY), pt(coreW, trafalgarY), trafalgarWidth),
];
