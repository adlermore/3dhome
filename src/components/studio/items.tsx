"use client";

import { Line } from "@react-three/drei";
import { type RootState, type ThreeEvent, useThree } from "@react-three/fiber";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { buildElement } from "@/lib/element-mesh";
import { ELEMENTS, liftOf } from "@/lib/elements";
import { dragPose, roomFrames, type Frame, type Pose } from "@/lib/placement";
import { useStudio } from "@/lib/store";
import type { Item, Plan } from "@/lib/types";

const PRIMARY = "#c58a45";
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();

/** The twelve edges of a unit cube, as point pairs. */
const CUBE_EDGES = (() => {
  const pts: [number, number, number][] = [];
  const c = [-0.5, 0.5];
  for (const a of c)
    for (const b of c) {
      pts.push([-0.5, a, b], [0.5, a, b]);
      pts.push([a, -0.5, b], [a, 0.5, b]);
      pts.push([a, b, -0.5], [a, b, 0.5]);
    }
  return pts;
})();

/** Takes the camera away from the orbit controls while an element is in hand, and gives it back after. */
function orbit(get: () => RootState, on: boolean) {
  const controls = get().controls as { enabled: boolean } | null;
  if (controls) controls.enabled = on;
}

interface Drag {
  pointer: number;
  /** from the grabbed point to the element's centre, on the plan */
  dx: number;
  dy: number;
  /** height the element was grabbed at: the cursor is followed on that level */
  level: number;
  startX: number;
  startY: number;
  moved: boolean;
  pose: Pose;
}

const ItemMesh = memo(function ItemMesh({
  item,
  frames,
  ox,
  oy,
  ceiling,
  selected,
}: {
  item: Item;
  frames: Frame[];
  /** plan coordinates of the scene's origin */
  ox: number;
  oy: number;
  ceiling: number;
  selected: boolean;
}) {
  const def = ELEMENTS[item.kind];
  const lift = liftOf(def, ceiling);
  const get = useThree((s) => s.get);
  const [hovered, setHovered] = useState(false);
  const drag = useRef<Drag | null>(null);

  // While dragged the element follows the cursor on its own; the plan hears of the move once, on release.
  const [live, setLive] = useState<Pose | null>(null);
  const [seen, setSeen] = useState(item);
  if (seen !== item) {
    setSeen(item);
    setLive(null);
  }
  const pose = live ?? item;

  const built = useMemo(() => buildElement(item.kind, item.color), [item.kind, item.color]);
  useEffect(() => () => built.dispose(), [built]);

  /** whether the pointer is on this element — read when it goes away */
  const hot = useRef(false);
  useEffect(
    () => () => {
      // removed while in hand or under the pointer (Delete, undo, a new project): give back the camera and the cursor
      if (drag.current) orbit(get, true);
      if (drag.current || hot.current) document.body.style.cursor = "";
    },
    [get],
  );

  /** Where the cursor's ray meets the horizontal plane at `level`, in plan coordinates. */
  const planPoint = (e: ThreeEvent<PointerEvent>, level: number) => {
    dragPlane.constant = -level;
    if (!e.ray.intersectPlane(dragPlane, hitPoint)) return null;
    return { x: hitPoint.x + ox, y: hitPoint.z + oy };
  };
  const capture = (e: ThreeEvent<PointerEvent>) => e.target as unknown as Element;

  const release = (e: ThreeEvent<PointerEvent>, commit: boolean) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    e.stopPropagation();
    drag.current = null;
    capture(e).releasePointerCapture(e.pointerId);
    orbit(get, true);
    document.body.style.cursor = hovered ? "grab" : "";
    if (!commit) {
      setLive(null);
    } else if (d.moved) {
      useStudio.getState().updateItem(item.id, d.pose, `move:${Date.now()}`);
    } else {
      // a plain tap: on small screens this brings up the element's settings
      useStudio.setState((s) => ({ inspectNonce: s.inspectNonce + 1 }));
    }
  };

  const w = def.w + 0.05;
  const d = def.d + 0.05;
  const h = Math.max(def.h, 0.05) + 0.03;

  return (
    <group position={[pose.x, 0, pose.y]} rotation={[0, pose.rot, 0]}>
      <primitive object={built.object} position={[0, lift, 0]} />

      {/* One box takes the pointer for the whole element — easy to grab, however thin its parts. */}
      <mesh
        geometry={unitBox}
        position={[0, lift + h / 2, 0]}
        scale={[w, h, d]}
        visible={false}
        onClick={(e) => e.stopPropagation()}
        onPointerOver={(e) => {
          e.stopPropagation();
          hot.current = true;
          setHovered(true);
          if (!drag.current) document.body.style.cursor = "grab";
        }}
        onPointerOut={() => {
          hot.current = false;
          setHovered(false);
          if (!drag.current) document.body.style.cursor = "";
        }}
        onPointerDown={(e) => {
          if (e.nativeEvent.button !== 0) return;
          e.stopPropagation();
          const s = useStudio.getState();
          if (s.itemId !== item.id) s.selectItem(item.id);
          if (s.autoRotate) s.set({ autoRotate: false });
          const p = planPoint(e, e.point.y);
          if (!p) return;
          drag.current = {
            pointer: e.pointerId,
            dx: item.x - p.x,
            dy: item.y - p.y,
            level: e.point.y,
            startX: e.nativeEvent.clientX,
            startY: e.nativeEvent.clientY,
            moved: false,
            pose: { x: item.x, y: item.y, rot: item.rot },
          };
          capture(e).setPointerCapture(e.pointerId);
          orbit(get, false);
          document.body.style.cursor = "grabbing";
        }}
        onPointerMove={(e) => {
          const g = drag.current;
          if (!g || g.pointer !== e.pointerId) return;
          e.stopPropagation();
          if (!g.moved) {
            // a few pixels of slack, so a click doesn't nudge the element
            if (Math.hypot(e.nativeEvent.clientX - g.startX, e.nativeEvent.clientY - g.startY) < 4) return;
            g.moved = true;
          }
          const p = planPoint(e, g.level);
          if (!p) return;
          const next = dragPose(item.kind, { x: p.x + g.dx, y: p.y + g.dy }, g.pose.rot, frames);
          if (!next) return;
          g.pose = next;
          setLive(next);
        }}
        onPointerUp={(e) => release(e, true)}
        onPointerCancel={(e) => release(e, false)}
      />

      {(selected || hovered) && (
        <Line
          points={CUBE_EDGES}
          segments
          position={[0, lift + h / 2, 0]}
          scale={[w, h, d]}
          color={selected ? PRIMARY : "#ffffff"}
          lineWidth={selected ? 2 : 1.25}
          transparent
          opacity={selected ? 1 : 0.8}
          depthTest={false}
          depthWrite={false}
          renderOrder={8}
        />
      )}
    </group>
  );
});

/** Furniture, appliances and fixtures standing in the rooms. */
export function Items({ plan, ox, oy }: { plan: Plan; ox: number; oy: number }) {
  const itemId = useStudio((s) => s.itemId);
  const { rooms, openings } = plan;
  const frames = useMemo(() => roomFrames({ rooms, openings }), [rooms, openings]);
  return (
    <>
      {plan.items.map((item) => (
        <ItemMesh
          key={item.id}
          item={item}
          frames={frames}
          ox={ox}
          oy={oy}
          ceiling={plan.ceilingHeight}
          selected={item.id === itemId}
        />
      ))}
    </>
  );
}
