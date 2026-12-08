/**
 * How the viewer's grid (in `ifc` and `plan`) shares the ground's level with the surfaces already there, without
 * z-fighting and without showing through floors.
 *
 * The grid lies exactly on the ground level (`groundPlaneY`), which is also where the ground slab's top
 * face is and, in most models, where the ground floor's slab top is. Three surfaces are then coplanar,
 * and a few millimetres of lift cannot tell them apart: a lifted grid would be drawn over the floors
 * inside the building, and a grid at the level would fight both. So the grid stays exactly on the level
 * and the depth buffer ranks them with polygon offsets (a bias added to a surface's depth; larger is
 * further away). The viewer gives each Fragments material the bias `FRAGMENTS_BIAS` (engine.ts):
 *
 * - floors, walls and every other element: `FRAGMENTS_BIAS`, the nearest, so a floor slab covers the grid;
 * - the grid: `GRID_BIAS`, behind the floors but in front of the ground, so it reads as lines on the ground;
 * - the ground (its slab): `TERRAIN_BIAS`, the furthest, so the grid is drawn over it. Only in the styles
 *   that show this grid, `ifc` and `plan` (scene/style.ts); the others keep `FRAGMENTS_BIAS`.
 *
 * The grid is drawn after the ground (`renderOrder`), because the ground is solid beside the building and
 * would otherwise cover the lines, and it does not write depth, so it hides nothing behind it. It is
 * one-sided, seen from above only, as the blueprint's is: from below the ground it would be a plane of
 * lines drawn over the walls and floors above it.
 */
import * as THREE from "three";

/** The polygon offset (factor and units) Fragments gives its materials. */
export const FRAGMENTS_BIAS = 1;
/** The grid's: behind the elements, in front of the ground. */
export const GRID_BIAS = 2;
/** The ground's: behind the grid. */
export const TERRAIN_BIAS = 3;

/** Rank a polygon offset on a material (`factor` and `units` both `bias`). */
export function setDepthBias(material: THREE.Material, bias: number): void {
  material.polygonOffset = true;
  material.polygonOffsetFactor = bias;
  material.polygonOffsetUnits = bias;
}

/** Make the viewer's grid mesh lie on the ground without fighting it: see the file's comment. */
export function prepareGrid(grid: THREE.Mesh): void {
  const material = grid.material as THREE.Material;
  setDepthBias(material, GRID_BIAS);
  material.depthWrite = false;
  // The grid's plane is flipped from the XY plane three.js builds (OBC maps its y to z), which reverses
  // its winding, so the face that points up is the back one.
  material.side = THREE.BackSide;
  grid.renderOrder = 1;
}
