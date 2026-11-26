"use client";

import { Environment, Grid, Lightformer, Line, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, N8AO, ToneMapping } from "@react-three/postprocessing";
import { useTheme } from "next-themes";
import { ToneMappingMode } from "postprocessing";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { buildWalls, centroid, insetPolygon, planBounds, polygonArea } from "@/lib/geometry";
import { num } from "@/lib/i18n";
import { FLOORS } from "@/lib/materials";
import { useStudio, useT } from "@/lib/store";
import { floorKey, getFloorTexture, pruneFloorTextures } from "@/lib/textures";
import type { Plan, Room } from "@/lib/types";
import { Items } from "./items";

/** Scene colours that follow the UI theme (the WebGL canvas can't read CSS variables). */
interface Look {
  bg: string;
  glow: string;
  cap: string;
  cell: string;
  section: string;
  tag: string;
  tagText: string;
  tagMuted: string;
  tagBorder: string;
}
const LIGHT: Look = {
  bg: "#e9e5dd",
  glow: "#f7f4ee",
  cap: "#33302c",
  cell: "#dad4c9",
  section: "#cbc4b7",
  tag: "#fffefb",
  tagText: "#1e1c1a",
  tagMuted: "#6b655c",
  tagBorder: "#d9d1c2",
};
const DARK: Look = {
  bg: "#101010",
  glow: "#292725",
  cap: "#e6e1d8",
  cell: "#1c1b1a",
  section: "#2a2927",
  tag: "#1f1e1c",
  tagText: "#f3f0eb",
  tagMuted: "#a39d94",
  tagBorder: "#3d3a37",
};
const PRIMARY = "#c58a45";
const CUT_HEIGHT = 1.1;
const ORIGIN = new THREE.Vector3();
const unitBox = new THREE.BoxGeometry(1, 1, 1);

let canvasEl: HTMLCanvasElement | null = null;
/** PNG of the current view (the canvas keeps its drawing buffer for this). */
export function captureScene(): string | null {
  return canvasEl?.toDataURL("image/png") ?? null;
}

function Floor({ room, state }: { room: Room; state: "selected" | "hovered" | null }) {
  const geometry = useMemo(() => {
    // Plan y is flipped so that, once laid flat, it runs along +z.
    const shape = new THREE.Shape(room.polygon.map((p) => new THREE.Vector2(p.x, -p.y)));
    return new THREE.ShapeGeometry(shape);
  }, [room.polygon]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const texture = getFloorTexture(room.floor, room.floorColor);
  // Traced just inside the baseboards, so it lies on the floor you can actually see.
  const outline = useMemo(() => {
    const pts = insetPolygon(room.polygon, 0.115).map((p) => [p.x, 0.012, p.y] as [number, number, number]);
    return [...pts, pts[0]];
  }, [room.polygon]);

  return (
    <>
      <mesh
        geometry={geometry}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta > 4) return; // that was an orbit drag, not a click
          useStudio.getState().select(room.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
          useStudio.setState({ hoveredId: room.id });
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
          useStudio.setState((s) => (s.hoveredId === room.id ? { hoveredId: null } : s));
        }}
      >
        <meshStandardMaterial map={texture} roughness={FLOORS[room.floor].roughness} envMapIntensity={0.9} />
      </mesh>
      {/* White line in a dark casing: reads on any floor, light or dark. Walls hide it like the floor itself. */}
      {state === "selected" && (
        <>
          <Line points={outline} color="#1e1c1a" lineWidth={4.5} depthWrite={false} transparent renderOrder={5} />
          <Line points={outline} color="#ffffff" lineWidth={2} depthWrite={false} transparent renderOrder={6} />
        </>
      )}
      {state === "hovered" && (
        <Line points={outline} color="#ffffff" lineWidth={1.5} depthWrite={false} transparent opacity={0.8} renderOrder={5} />
      )}
    </>
  );
}

function Walls({
  plan,
  height,
  cap,
  selectedId,
}: {
  plan: Plan;
  height: number;
  cap: string;
  selectedId: string | null;
}) {
  // Keyed on the rooms and openings, not the plan: moving furniture doesn't rebuild the walls.
  const { rooms, openings } = plan;
  const pieces = useMemo(() => buildWalls({ rooms, openings }, height), [rooms, openings, height]);

  const colors = useMemo(
    () => [...new Set(pieces.filter((p) => p.kind === "wall").map((p) => p.color))].sort().join(","),
    [pieces],
  );
  const mats = useMemo(() => {
    const sides = new Map<string, THREE.MeshStandardMaterial>();
    for (const c of colors.split(",").filter(Boolean)) {
      sides.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.94 }));
    }
    return {
      sides,
      cap: new THREE.MeshStandardMaterial({ color: cap, roughness: 0.9 }),
      // the selected room's own half of each wall: a brand-coloured ring along its perimeter
      capSelected: new THREE.MeshStandardMaterial({ color: PRIMARY, roughness: 0.7 }),
      trim: new THREE.MeshStandardMaterial({ color: "#f7f5f0", roughness: 0.55 }),
      door: new THREE.MeshStandardMaterial({ color: "#ece6da", roughness: 0.6 }),
      glass: new THREE.MeshStandardMaterial({
        color: "#cfe6f2",
        transparent: true,
        opacity: 0.22,
        roughness: 0.05,
        metalness: 0.1,
        depthWrite: false,
      }),
    };
  }, [colors, cap]);
  useEffect(
    () => () => {
      mats.sides.forEach((m) => m.dispose());
      mats.cap.dispose();
      mats.capSelected.dispose();
      mats.trim.dispose();
      mats.door.dispose();
      mats.glass.dispose();
    },
    [mats],
  );

  return (
    <>
      {pieces.map((p) => {
        let material: THREE.Material | THREE.Material[];
        if (p.kind === "glass") material = mats.glass;
        else if (p.kind === "trim") material = mats.trim;
        else if (p.kind === "door") material = mats.door;
        else {
          const side = mats.sides.get(p.color) ?? mats.trim;
          // box faces: +x, -x, +y (top), -y, +z, -z
          const top = !p.capped ? side : p.owner && p.owner === selectedId ? mats.capSelected : mats.cap;
          material = [side, side, top, side, side, side];
        }
        const solid = p.kind !== "glass";
        return (
          <mesh
            key={p.key}
            geometry={unitBox}
            material={material}
            position={[p.x, p.y, p.z]}
            rotation={[0, p.angle, 0]}
            scale={[p.length, p.height, p.thickness]}
            castShadow={solid}
            receiveShadow={solid}
          />
        );
      })}
    </>
  );
}

/** Room tag drawn to a canvas, shown as a sprite at a fixed pixel size and always on top. */
function Label({ room, active, look, fonts }: { room: Room; active: boolean; look: Look; fonts: number }) {
  const t = useT();
  const viewport = useThree((s) => s.size);
  const fov = useThree((s) => (s.camera as THREE.PerspectiveCamera).fov);
  const sub = `${num(polygonArea(room.polygon))} ${t.sqm}`;

  const { texture, w, h } = useMemo(() => {
    const k = 2; // draw at 2× for sharp text
    const family = getComputedStyle(document.body).fontFamily || "sans-serif";
    const f1 = `600 ${12.5 * k}px ${family}`;
    const f2 = `400 ${12 * k}px ${family}`;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    ctx.font = f1;
    const w1 = ctx.measureText(room.name).width;
    ctx.font = f2;
    const w2 = ctx.measureText(sub).width;
    const pad = 9 * k;
    const gap = 6 * k;
    canvas.width = Math.ceil(w1 + gap + w2 + pad * 2);
    canvas.height = 26 * k;

    const r = 7 * k;
    const inset = k / 2;
    ctx.beginPath();
    ctx.roundRect(inset, inset, canvas.width - k, canvas.height - k, r);
    ctx.fillStyle = active ? PRIMARY : look.tag;
    ctx.fill();
    ctx.lineWidth = k;
    ctx.strokeStyle = active ? "#a8732f" : look.tagBorder;
    ctx.stroke();

    ctx.textBaseline = "middle";
    const mid = canvas.height / 2 + k * 0.75;
    ctx.font = f1;
    ctx.fillStyle = active ? "#1b160f" : look.tagText;
    ctx.fillText(room.name, pad, mid);
    ctx.font = f2;
    ctx.fillStyle = active ? "rgba(27,22,15,0.72)" : look.tagMuted;
    ctx.fillText(sub, pad + w1 + gap, mid);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { texture, w: canvas.width / k, h: canvas.height / k };
    // `fonts` re-draws the tag once web fonts have loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.name, sub, active, look, fonts]);
  useEffect(() => () => texture.dispose(), [texture]);

  const c = useMemo(() => centroid(room.polygon), [room.polygon]);
  // Without size attenuation a sprite is drawn as if one unit from the camera.
  const px = (2 * Math.tan((fov * Math.PI) / 360)) / viewport.height;
  return (
    <sprite position={[c.x, 0.25, c.y]} scale={[w * px, h * px, 1]} renderOrder={10}>
      <spriteMaterial map={texture} sizeAttenuation={false} depthTest={false} depthWrite={false} transparent />
    </sprite>
  );
}

/** The table the model stands on: a pool of light, a 1 m grid and the cast shadow. */
function Stage({ radius, look }: { radius: number; look: Look }) {
  const glow = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    g.addColorStop(0, look.glow);
    g.addColorStop(0.55, look.bg);
    g.addColorStop(1, look.bg);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [look]);
  useEffect(() => () => glow.dispose(), [glow]);

  const size = radius * 14;
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
        <planeGeometry args={[size, size]} />
        <meshBasicMaterial map={glow} />
      </mesh>
      <Grid
        position={[0, -0.025, 0]}
        infiniteGrid
        followCamera={false}
        cellSize={1}
        cellThickness={0.7}
        cellColor={look.cell}
        sectionSize={5}
        sectionThickness={1.1}
        sectionColor={look.section}
        fadeDistance={radius * 9}
        fadeStrength={2.5}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[size, size]} />
        <shadowMaterial opacity={0.28} depthWrite={false} />
      </mesh>
    </>
  );
}

/** Camera position as distance, tilt from vertical and turn around the model. */
interface Orbit {
  r: number;
  phi: number;
  theta: number;
}
const orbitFor = (view: "3d" | "top", radius: number, aspect = 1.2): Orbit => {
  // A narrow (phone) viewport needs the camera further back to fit the model's width.
  const fit = Math.max(1, 0.95 / aspect);
  return view === "top"
    ? { r: radius * 4.2 * fit, phi: 0.001, theta: 0 }
    : // steep enough to look over the near walls onto the floors
      { r: radius * 3.9 * fit, phi: 0.6, theta: 0.42 };
};
const sph = new THREE.Spherical();
const offset = new THREE.Vector3();

function CameraRig({ radius }: { radius: number }) {
  const view = useStudio((s) => s.view);
  const nonce = useStudio((s) => s.viewNonce);
  const camera = useThree((s) => s.camera);
  const get = useThree((s) => s.get);
  const controls = useThree((s) => s.controls) as unknown as
    | (THREE.EventDispatcher<{ start: object }> & { target: THREE.Vector3; update: () => void })
    | null;
  const goal = useRef<Orbit | null>(null);
  const placed = useRef(false);

  useEffect(() => {
    const { size } = get();
    const next = orbitFor(view, radius, size.width / size.height);
    if (placed.current) {
      goal.current = next;
    } else {
      camera.position.setFromSphericalCoords(next.r, next.phi, next.theta);
      camera.lookAt(ORIGIN);
      placed.current = true;
    }
  }, [view, nonce, radius, camera, get]);

  // Grabbing the model takes over from any camera move in progress.
  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      goal.current = null;
    };
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  // The camera travels around the model (angles and distance), not through it,
  // and the top view always lands square to the drawing.
  useFrame((_, dt) => {
    const g = goal.current;
    if (!g || !controls) return;
    const k = 1 - Math.exp(-6 * Math.min(dt, 0.1));
    controls.target.lerp(ORIGIN, k);
    sph.setFromVector3(offset.copy(camera.position).sub(controls.target));
    let turn = g.theta - sph.theta;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn)); // the short way round
    const tilt = g.phi - sph.phi;
    const dolly = g.r - sph.radius;
    sph.theta += turn * k;
    sph.phi += tilt * k;
    sph.radius += dolly * k;
    camera.position.setFromSpherical(sph).add(controls.target);
    controls.update();
    if (Math.abs(turn) < 0.002 && Math.abs(tilt) < 0.002 && Math.abs(dolly) < 0.02) goal.current = null;
  });
  return null;
}

export default function Scene({ plan }: { plan: Plan }) {
  const selectedId = useStudio((s) => s.selectedId);
  const hoveredId = useStudio((s) => s.hoveredId);
  const walls = useStudio((s) => s.walls);
  const labels = useStudio((s) => s.labels);
  const view = useStudio((s) => s.view);
  const autoRotate = useStudio((s) => s.autoRotate);
  const { resolvedTheme } = useTheme();
  const look = resolvedTheme === "dark" ? DARK : LIGHT;

  const { cx, cz, radius } = useMemo(() => {
    const b = planBounds(plan);
    return {
      cx: (b.minX + b.maxX) / 2,
      cz: (b.minY + b.maxY) / 2,
      radius: Math.max(3, Math.hypot(b.maxX - b.minX, b.maxY - b.minY) / 2),
    };
  }, [plan]);

  useEffect(() => {
    pruneFloorTextures(new Set(plan.rooms.map((r) => floorKey(r.floor, r.floorColor))));
  }, [plan]);

  const [fonts, setFonts] = useState(0);
  useEffect(() => {
    let alive = true;
    document.fonts.ready.then(() => alive && setFonts(1));
    return () => {
      alive = false;
    };
  }, []);

  // Render quality steps down by itself on slow devices: 2 = sharp + corner shading,
  // 1 = standard resolution, 0 = no corner shading. /?quality=high|low pins it.
  const [pinned] = useState(() => new URLSearchParams(window.location.search).get("quality"));
  const [tier, setTier] = useState(pinned === "low" ? 0 : 2);

  const height = walls === "cut" ? CUT_HEIGHT : plan.ceilingHeight;
  const start = useMemo(() => {
    const o = orbitFor("3d", radius);
    return new THREE.Vector3().setFromSphericalCoords(o.r, o.phi, o.theta).toArray();
  }, [radius]);

  return (
    <Canvas
      shadows="percentage"
      dpr={tier === 2 ? [1, 1.75] : 1}
      gl={{ preserveDrawingBuffer: true, antialias: false, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        canvasEl = gl.domElement;
      }}
      onPointerMissed={() => useStudio.getState().select(null)}
      camera={{ fov: 32, near: 0.1, far: 800, position: start }}
    >
      <color attach="background" args={[look.bg]} />
      {!pinned && <PerformanceMonitor onDecline={() => setTier((q) => Math.max(0, q - 1))} />}

      {/* Studio lighting: a soft overhead box and two side fills, rendered once into an environment map. */}
      <Environment resolution={256} frames={1}>
        <mesh scale={60}>
          <sphereGeometry args={[1, 32, 16]} />
          <meshBasicMaterial color="#b4b4b2" side={THREE.BackSide} />
        </mesh>
        {/* Neutral white throughout: any tint here would shift every paint and floor colour. */}
        <Lightformer form="rect" intensity={2.1} color="#ffffff" position={[0, 9, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[16, 16, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#ffffff" position={[-12, 3, 2]} rotation={[0, Math.PI / 2, 0]} scale={[14, 6, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ffffff" position={[12, 3, -2]} rotation={[0, -Math.PI / 2, 0]} scale={[14, 6, 1]} />
      </Environment>
      <directionalLight
        position={[-radius * 1.1, radius * 2.8, radius * 1.5]}
        intensity={1.1}
        color="#fffdf8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={4}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-radius * 1.5, radius * 1.5, radius * 1.5, -radius * 1.5, 0.1, radius * 9]}
        />
      </directionalLight>

      <Stage radius={radius} look={look} />

      <group position={[-cx, 0, -cz]}>
        {plan.rooms.map((room) => (
          <Floor
            key={room.id}
            room={room}
            state={room.id === selectedId ? "selected" : room.id === hoveredId ? "hovered" : null}
          />
        ))}
        <Walls plan={plan} height={height} cap={look.cap} selectedId={selectedId} />
        <Items plan={plan} ox={cx} oy={cz} />
        {labels &&
          plan.rooms.map((room) => (
            <Label key={room.id} room={room} active={room.id === selectedId} look={look} fonts={fonts} />
          ))}
      </group>

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.09}
        minDistance={2.5}
        maxDistance={radius * 14}
        maxPolarAngle={Math.PI / 2 - 0.06}
        autoRotate={autoRotate && view === "3d"}
        autoRotateSpeed={0.6}
        onStart={() => useStudio.setState({ autoRotate: false })}
      />
      <CameraRig radius={radius} />

      {/* Contact shading in corners, then a tone curve that keeps paint colours true. */}
      {tier > 0 ? (
        <EffectComposer key="ao" multisampling={4}>
          <N8AO halfRes quality="medium" aoRadius={0.9} distanceFalloff={1} intensity={1.7} color="#16130f" />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        </EffectComposer>
      ) : (
        <EffectComposer key="plain" multisampling={4}>
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
