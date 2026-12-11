/**
 * The depth range of the viewer's cameras, in scene metres: the orthographic camera's far plane
 * and, mirrored, its near plane, and the floor of the perspective far plane, which grows with the
 * horizon field. A building is tens of metres and the field kilometres, so this is far beyond any
 * view of either; beyond it the depth buffer's precision, not the picture, is what runs out.
 */
export const CAMERA_DEPTH_M = 20_000;
