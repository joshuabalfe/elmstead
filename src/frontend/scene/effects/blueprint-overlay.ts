/**
 * The blueprint's treatment of the viewer's overlays: the room, furnishing and hover labels and the
 * dimension lines. The viewer draws them over the effect so they stay crisp, in the plan's colours:
 * dark ink in a white halo, which on blue paper reads as a grey sticker. Here the same drawing is
 * recoloured as it is drawn, as a draughtsman would letter a print: pale text in a halo of paper blue,
 * and pale dimension lines. Nothing about the overlays' geometry, size or position changes, and they
 * are still drawn by the viewer after the effect, so they are as sharp as in any other style.
 *
 * The recolouring is a shader patch on a label's material and a colour change on a dark line's
 * material. Both are undone by `dispose()`, which the viewer calls when the style is switched away.
 * Red constraint text and spans keep their hue (the label is lightened, the span is left alone).
 */
import * as THREE from "three";
import { chainShaderPatch } from "./patch.js";
import { isOverlay } from "../overlay-mark.js";
import { DIMENSION_LINE, LABEL_HALO, LABEL_INK } from "./blueprint-palette.js";

const linear = (hex: number) => new THREE.Color(hex);
const glsl = (c: THREE.Color) => `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;

/** Inserted after the label's texture is read: the halo becomes paper blue, the lettering pale. */
const LABEL_GLSL = /* glsl */ `
  {
    vec3 bpc = diffuseColor.rgb;
    float bpWhite = min(bpc.r, min(bpc.g, bpc.b));
    float bpSat = max(bpc.r, max(bpc.g, bpc.b)) - bpWhite;
    float bpText = 1.0 - smoothstep(0.3, 0.8, bpWhite);
    vec3 bpLetter = mix(${glsl(linear(LABEL_INK))}, mix(bpc, vec3(1.0), 0.4), smoothstep(0.08, 0.3, bpSat));
    diffuseColor.rgb = mix(${glsl(linear(LABEL_HALO))}, bpLetter, bpText);
  }
`;

interface Saved {
  onBeforeCompile: THREE.Material["onBeforeCompile"];
  customProgramCacheKey: THREE.Material["customProgramCacheKey"];
  color?: THREE.Color;
}

type Coloured = THREE.Material & { color?: THREE.Color; map?: THREE.Texture | null };

export class BlueprintOverlay {
  private readonly saved = new Map<THREE.Material, Saved>();
  private readonly seen = new WeakSet<THREE.Material>();
  private readonly dimension = linear(DIMENSION_LINE);
  private readonly visit = (o: THREE.Object3D) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    if (Array.isArray(m)) for (const one of m) this.tint(one);
    else this.tint(m);
  };

  /** Recolour every overlay material not yet seen. Cheap when there is nothing new; allocates nothing. */
  update(scene: THREE.Scene): void {
    for (const child of scene.children) if (isOverlay(child)) child.traverse(this.visit);
  }

  private tint(m: THREE.Material): void {
    if (this.seen.has(m)) return;
    this.seen.add(m);
    const c = m as Coloured;
    const record = (): Saved => ({
      onBeforeCompile: m.onBeforeCompile,
      customProgramCacheKey: m.customProgramCacheKey,
      ...(c.color ? { color: c.color.clone() } : {}),
    });
    if (c.map) {
      this.saved.set(m, record());
      chainShaderPatch(m, "blueprint-label", (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>\n${LABEL_GLSL}`,
        );
      });
      m.needsUpdate = true;
    } else if (
      c.color &&
      ((m as { isLineMaterial?: boolean }).isLineMaterial || (m as THREE.LineBasicMaterial).isLineBasicMaterial)
    ) {
      // Only the dark, grey dimension and tick lines: a constraint's red span and any marker keep their colour.
      const { r, g, b } = c.color;
      if (Math.max(r, g, b) - Math.min(r, g, b) < 0.1 && Math.max(r, g, b) < 0.4) {
        this.saved.set(m, record());
        c.color.copy(this.dimension);
      }
    }
  }

  /** Put every overlay material back as the viewer made it. */
  dispose(): void {
    for (const [m, was] of this.saved) {
      m.onBeforeCompile = was.onBeforeCompile;
      m.customProgramCacheKey = was.customProgramCacheKey;
      const c = m as Coloured;
      if (was.color && c.color) c.color.copy(was.color);
      m.needsUpdate = true;
      this.seen.delete(m);
    }
    this.saved.clear();
  }
}
