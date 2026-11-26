import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ELEMENTS, type MatId } from "./elements";
import { ELEMENT_IDS, type ElementId } from "./types";

type Fixed = Exclude<MatId, "main" | "main2">;

const FIXED: Record<Fixed, THREE.MeshStandardMaterialParameters> = {
  white: { color: "#f4f3ef", roughness: 0.3 },
  steel: { color: "#c6c9cb", roughness: 0.35, metalness: 0.85 },
  chrome: { color: "#e3e6e8", roughness: 0.14, metalness: 1 },
  black: { color: "#19191b", roughness: 0.2 },
  dark: { color: "#3a3b3d", roughness: 0.65 },
  wood: { color: "#b88a58", roughness: 0.6 },
  linen: { color: "#efeae0", roughness: 0.95 },
  stone: { color: "#d6d2c9", roughness: 0.45 },
  glass: { color: "#cfe6f2", roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false },
  mirror: { color: "#eef3f4", roughness: 0.04, metalness: 1 },
  leaf: { color: "#5f7d52", roughness: 0.9 },
  clay: { color: "#b9785a", roughness: 0.8 },
  shade: { color: "#f6ecd8", roughness: 0.9, emissive: "#ffcf8a", emissiveIntensity: 0.35 },
};

const fixed = new Map<Fixed, THREE.MeshStandardMaterial>();
function fixedMaterial(id: Fixed) {
  let m = fixed.get(id);
  if (!m) fixed.set(id, (m = new THREE.MeshStandardMaterial(FIXED[id])));
  return m;
}

/** A second tone of the main colour — cushions against a frame: lighter, or darker when there is no lighter. */
function tone(hex: string) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return c.setHSL(hsl.h, hsl.s, hsl.l > 0.72 ? hsl.l - 0.07 : hsl.l + 0.08);
}

const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 28),
  ball: new THREE.IcosahedronGeometry(0.5, 1),
};

/** One geometry per material for each kind of element — shared by every copy of it in the scene. */
const shapes = new Map<ElementId, [MatId, THREE.BufferGeometry][]>();

function shapesOf(kind: ElementId) {
  const hit = shapes.get(kind);
  if (hit) return hit;

  const byMat = new Map<MatId, THREE.BufferGeometry[]>();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();
  for (const part of ELEMENTS[kind].parts) {
    const [w, h, d] = part.s;
    const rounded = part.g === "rbox";
    const src = rounded ? new RoundedBoxGeometry(w, h, d, 2, part.r) : UNIT[part.g as keyof typeof UNIT].clone();
    q.setFromEuler(euler.set(...(part.rot ?? [0, 0, 0])));
    m4.compose(new THREE.Vector3(...part.p), q, rounded ? new THREE.Vector3(1, 1, 1) : new THREE.Vector3(w, h, d));
    src.applyMatrix4(m4);
    // Merging needs like with like: everything goes in without an index.
    const g = src.index ? src.toNonIndexed() : src;
    if (g !== src) src.dispose();
    // Foliage keeps its facets.
    if (part.g === "ball") g.computeVertexNormals();
    const list = byMat.get(part.m);
    if (list) list.push(g);
    else byMat.set(part.m, [g]);
  }

  const out: [MatId, THREE.BufferGeometry][] = [];
  for (const [mat, list] of byMat) {
    const merged = list.length === 1 ? list[0] : mergeGeometries(list);
    if (!merged) continue;
    if (list.length > 1) list.forEach((g) => g.dispose());
    out.push([mat, merged]);
  }
  shapes.set(kind, out);
  return out;
}

export interface BuiltElement {
  object: THREE.Group;
  dispose: () => void;
}

/**
 * The model of an element, standing on the origin with its front along +z.
 * Geometry and the fixed materials are shared; only the two tones of its own
 * colour belong to this copy, and `dispose` frees them.
 */
export function buildElement(kind: ElementId, color?: string): BuiltElement {
  const def = ELEMENTS[kind];
  const main = color ?? def.color;
  const own: THREE.Material[] = [];
  const object = new THREE.Group();

  for (const [mat, geometry] of shapesOf(kind)) {
    let material: THREE.Material;
    if (mat === "main" || mat === "main2") {
      material = new THREE.MeshStandardMaterial({
        color: mat === "main" ? main : tone(main),
        roughness: def.roughness ?? 0.7,
        metalness: def.metalness ?? 0,
      });
      own.push(material);
    } else {
      material = fixedMaterial(mat);
    }
    const mesh = new THREE.Mesh(geometry, material);
    const solid = mat !== "glass";
    mesh.castShadow = solid;
    mesh.receiveShadow = solid;
    object.add(mesh);
  }
  return { object, dispose: () => own.forEach((m) => m.dispose()) };
}

/* ── library pictures ───────────────────────────────────────────────── */

const thumbs = new Map<ElementId, string>();
let thumbsTried = false;

/** Every element photographed once, from the front and a little above, on a spare WebGL context. */
function renderThumbs() {
  thumbsTried = true;
  let renderer: THREE.WebGLRenderer | null = null;
  try {
    const S = 192;
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(1);
    renderer.setSize(S, S, false);
    renderer.toneMapping = THREE.NeutralToneMapping;
    // held back a little, so white enamel keeps its shading
    renderer.toneMappingExposure = 0.82;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    const sun = new THREE.DirectionalLight("#fffdf8", 1.1);
    sun.position.set(-2, 4, 3);
    scene.add(sun);

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
    const from = new THREE.Vector3(0.66, 0.6, 1).normalize();
    // what lies flat (a rug) is looked at from higher up
    const fromAbove = new THREE.Vector3(0.5, 1.5, 1).normalize();
    const box = new THREE.Box3();
    const centre = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    const v = new THREE.Vector3();

    for (const kind of ELEMENT_IDS) {
      const built = buildElement(kind);
      scene.add(built.object);
      box.setFromObject(built.object);
      box.getCenter(centre);
      camera.position.copy(centre).addScaledVector(box.max.y - box.min.y < 0.1 ? fromAbove : from, 25);
      camera.lookAt(centre);
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      // Frame it exactly: the widest reach of the box's corners across and up the picture.
      let half = 0;
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(centre);
        half = Math.max(half, Math.abs(v.dot(right)), Math.abs(v.dot(up)));
      }
      half *= 1.1;
      camera.left = -half;
      camera.right = half;
      camera.top = half;
      camera.bottom = -half;
      camera.updateProjectionMatrix();

      renderer.render(scene, camera);
      thumbs.set(kind, renderer.domElement.toDataURL("image/png"));
      scene.remove(built.object);
      built.dispose();
    }

    env.dispose();
    pmrem.dispose();
    room.dispose();
  } catch {
    // No WebGL context to spare: the cards show their names only.
  } finally {
    renderer?.dispose();
    renderer?.forceContextLoss();
  }
}

/** Data-URL picture of an element for the library; empty when it couldn't be drawn. */
export function getElementThumb(kind: ElementId): string {
  if (!thumbsTried) renderThumbs();
  return thumbs.get(kind) ?? "";
}
