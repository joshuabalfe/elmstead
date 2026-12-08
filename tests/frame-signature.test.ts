/**
 * The fingerprint the renderer uses to skip ticks where the picture cannot have changed
 * (src/frontend/scene/frame-signature.ts): every kind of change that alters a frame must alter it, and
 * what does not alter a frame must not, or the renderer would draw for nothing. Plain three.js objects,
 * no GL.
 */
import * as THREE from "three";
import { beforeEach, describe, expect, it } from "vitest";
import { firstDifference, FrameSignature } from "../src/frontend/scene/frame-signature.js";

/** The parts of a WebGLRenderer the fingerprint reads. */
function fakeRenderer() {
  const state = { width: 800, height: 600, pixelRatio: 1 };
  const renderer = {
    getSize: (v: THREE.Vector2) => v.set(state.width, state.height),
    getPixelRatio: () => state.pixelRatio,
    toneMapping: THREE.NoToneMapping as THREE.ToneMapping,
    toneMappingExposure: 1,
    localClippingEnabled: false,
    clippingPlanes: [] as THREE.Plane[],
    info: { memory: { geometries: 5, textures: 2 } },
  };
  return { renderer: renderer as unknown as THREE.WebGLRenderer, state, raw: renderer };
}

describe("the frame fingerprint", () => {
  let scene: THREE.Scene;
  let camera: THREE.PerspectiveCamera;
  let mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  let group: THREE.Group;
  let rig: ReturnType<typeof fakeRenderer>;
  let extras: number[];
  const signature = new FrameSignature();
  const now = () => signature.compute(scene, camera, rig.renderer, extras);

  beforeEach(() => {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(50, 4 / 3, 0.1, 100);
    camera.position.set(5, 5, 5);
    camera.updateProjectionMatrix();
    group = new THREE.Group();
    mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x8899aa }));
    group.add(mesh);
    scene.add(group, new THREE.DirectionalLight(0xffffff, 1));
    rig = fakeRenderer();
    extras = [0, 0];
  });

  /** Each change, as a function that makes it; each must alter the fingerprint. */
  const changes: Record<string, () => void> = {
    "the camera moves": () => (camera.position.x += 0.001),
    "the camera turns": () => camera.quaternion.set(0, 0.1, 0, 0.995),
    "the camera zooms": () => {
      camera.zoom = 2;
      camera.updateProjectionMatrix();
    },
    "an object moves": () => (mesh.position.y += 0.001),
    "a parent moves": () => (group.position.x += 1),
    "an object is scaled": () => mesh.scale.setScalar(2),
    "an object is hidden": () => (mesh.visible = false),
    "an object is added": () => group.add(new THREE.Mesh(new THREE.BoxGeometry(), mesh.material)),
    "an object is removed": () => group.remove(mesh),
    "an object is drawn in another order": () => (mesh.renderOrder = 3),
    "an object moves to another layer": () => mesh.layers.set(2),
    "a material fades": () => (mesh.material.opacity = 0.5),
    "a material changes colour": () => mesh.material.color.set(0xff0000),
    "a material is marked for update": () => (mesh.material.needsUpdate = true),
    "a material becomes transparent": () => (mesh.material.transparent = true),
    "a material is replaced": () => (mesh.material = new THREE.MeshLambertMaterial({ color: 0x8899aa })),
    "an array of materials gains one": () =>
      ((mesh as unknown as { material: THREE.Material[] }).material = [mesh.material, new THREE.MeshBasicMaterial()]),
    "a texture is uploaded again": () => {
      const map = new THREE.Texture();
      mesh.material.map = map;
      signature.compute(scene, camera, rig.renderer, extras); // the map arrives…
      map.needsUpdate = true; // …and its pixels change
    },
    "geometry is changed in place": () => (mesh.geometry.attributes.position!.needsUpdate = true),
    "geometry is swapped": () => (mesh.geometry = new THREE.BoxGeometry(1, 1, 1)),
    "a draw range changes": () => mesh.geometry.setDrawRange(0, 12),
    "an instance moves": () => {
      const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, 4);
      group.add(inst);
      signature.compute(scene, camera, rig.renderer, extras);
      inst.setMatrixAt(0, new THREE.Matrix4().makeTranslation(1, 0, 0));
      inst.instanceMatrix.needsUpdate = true;
    },
    "instances are counted differently": () => {
      const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, 4);
      group.add(inst);
      signature.compute(scene, camera, rig.renderer, extras);
      inst.count = 2;
    },
    "a light dims": () => ((scene.children[1] as THREE.DirectionalLight).intensity = 0.5),
    "the background changes": () => (scene.background = new THREE.Color(0x123456)),
    "fog is added": () => (scene.fog = new THREE.Fog(0xffffff, 1, 10)),
    "the whole scene is drawn with one material": () => (scene.overrideMaterial = new THREE.MeshBasicMaterial()),
    "the canvas is resized": () => (rig.state.width = 801),
    "the pixel ratio changes": () => (rig.state.pixelRatio = 2),
    "a clipping plane is added": () => rig.raw.clippingPlanes.push(new THREE.Plane(new THREE.Vector3(0, 1, 0), 1)),
    "a clipping plane moves": () => {
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1);
      rig.raw.clippingPlanes.push(plane);
      signature.compute(scene, camera, rig.renderer, extras);
      plane.constant = 1.001;
    },
    "a geometry is disposed on the GPU": () => rig.raw.info.memory.geometries--,
    "a texture is uploaded": () => rig.raw.info.memory.textures++,
    "tone mapping changes": () => (rig.raw.toneMapping = THREE.ACESFilmicToneMapping),
    "a number the caller adds changes": () => (extras[1] = 1),
  };

  for (const [name, change] of Object.entries(changes)) {
    it(`changes when ${name}`, () => {
      const before = now();
      change();
      expect(now()).not.toBe(before);
    });
  }

  it("is the same for the same frame, however often it is asked", () => {
    expect(now()).toBe(now());
    expect(new FrameSignature().compute(scene, camera, rig.renderer, extras)).toBe(now());
  });

  it("does not change when three.js updates the world matrices, as it does each time it draws", () => {
    const before = now();
    group.position.set(1, 2, 3);
    const moved = now();
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    expect(now()).toBe(moved);
    expect(moved).not.toBe(before);
  });

  it("does not change when an object that is not drawn changes, or one below it", () => {
    const hidden = new THREE.Group();
    const inner = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    hidden.add(inner);
    hidden.visible = false;
    scene.add(hidden);
    const before = now();
    inner.position.x = 4;
    inner.material.opacity = 0.2;
    hidden.position.y = 9;
    expect(now()).toBe(before);
    hidden.visible = true;
    expect(now(), "showing it is a change").not.toBe(before);
  });

  it("does not change when something is set to the value it had", () => {
    const before = now();
    mesh.position.copy(mesh.position.clone());
    mesh.material.opacity = 1;
    mesh.material.color.set(0x8899aa);
    camera.position.set(5, 5, 5);
    rig.state.width = 800;
    expect(now()).toBe(before);
  });

  it("tells a change of a hair from none: its lanes see every bit of a number", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      camera.position.x = 5 + i * 1e-9;
      seen.add(now());
    }
    expect(seen.size).toBe(200);
  });

  describe("says where two frames first differ", () => {
    const parts = () => {
      now();
      return [signature.parts.slice(0, signature.partCount), signature.partCount] as const;
    };

    it("is -1 for the same frame", () => {
      const [a, n] = parts();
      const [b, m] = parts();
      expect(firstDifference(a, n, b, m)).toBe(-1);
    });

    it("is 0 for a change to the frame's own state", () => {
      const [a, n] = parts();
      camera.position.x += 1;
      const [b, m] = parts();
      expect(firstDifference(a, n, b, m)).toBe(0);
    });

    it("is 1 + the index of the scene child that changed", () => {
      const [a, n] = parts();
      mesh.position.y += 1; // inside the group, the scene's first child
      const [b, m] = parts();
      expect(firstDifference(a, n, b, m)).toBe(1);
      const [c, k] = parts();
      (scene.children[1] as THREE.DirectionalLight).intensity = 0.2; // the light, the second child
      const [d, l] = parts();
      expect(firstDifference(c, k, d, l)).toBe(2);
    });

    it("is the count when a child is added at the end", () => {
      const [a, n] = parts();
      scene.add(new THREE.Group());
      const [b, m] = parts();
      expect(firstDifference(a, n, b, m)).toBe(n);
    });
  });
});
