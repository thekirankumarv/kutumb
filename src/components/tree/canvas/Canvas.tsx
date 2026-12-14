"use client";

import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import { LAYOUT, type Point } from "@/lib/model/layout";
import { childLinkId, lineage, partnerLinkId, petLinkId, type Stub } from "@/lib/model/view";
import { useTree } from "../context";
import styles from "./Canvas.module.css";
import { PersonNode } from "./PersonNode";
import { useCamera, type Insets } from "./useCamera";

export interface Highlight {
  nodes: Set<string>;
  links: Set<string>;
}

export interface CanvasHandle {
  fit(insets?: Insets, instant?: boolean): void;
  fitIds(ids: string[], insets?: Insets): void;
  focus(id: string, insets?: Insets, zoom?: number): void;
  zoomBy(factor: number): void;
}

interface Props {
  positions: Map<string, Point>;
  selectedId: string | null;
  highlight: Highlight | null;
  pathing: boolean;
  intro: boolean;
  onSelect(id: string | null): void;
  onStub(stub: Stub): void;
  onDrag(id: string, x: number, y: number): void;
  onDrop(id: string): void;
  onInteract(): void;
}

interface Gesture {
  id?: string;
  stub?: Stub;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  moved: boolean;
}

const curve = (a: Point, b: Point) => `M${a.x},${a.y} C${a.x},${a.y + 100} ${b.x},${b.y - 120} ${b.x},${b.y}`;
const HEART = "M0 4.5C-7-1-5.5-7-2-7-1-7 0-6 0-4.5 0-6 1-7 2-7 5.5-7 7-1 0 4.5Z";

export const Canvas = forwardRef<CanvasHandle, Props>(function Canvas(
  { positions, selectedId, highlight, pathing, intro, onSelect, onStub, onDrag, onDrop, onInteract },
  ref,
) {
  const { view, persp, colorOf, describeId } = useTree();
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<SVGGElement>(null);
  const camera = useCamera(stageRef, worldRef);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [grabbing, setGrabbing] = useState(false);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; mid: { x: number; y: number } } | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      fit: (insets, instant) => camera.fitPoints([...positions.values()], insets, { instant }),
      fitIds: (ids, insets) =>
        camera.fitPoints(
          ids.map((id) => positions.get(id)).filter((p): p is Point => !!p),
          insets,
          { maxK: 1.1 },
        ),
      focus: (id, insets, zoom) => {
        const p = positions.get(id);
        if (p) camera.center(p, insets, zoom);
      },
      zoomBy: camera.zoomBy,
    }),
    [camera, positions],
  );

  const hover = useMemo(() => (hoverId && view.people.has(hoverId) ? lineage(view, hoverId) : null), [hoverId, view]);
  const active = highlight ?? hover;

  const unions = useMemo(
    () =>
      view.unions
        .map((u) => {
          const pts = u.partners.map((id) => positions.get(id)).filter((p): p is Point => !!p);
          if (!pts.length) {
            const kids = u.children.map((id) => positions.get(id)).filter((p): p is Point => !!p);
            if (kids.length < 2) return null;
            return { union: u, at: { x: kids.reduce((s, p) => s + p.x, 0) / kids.length, y: kids[0].y - LAYOUT.row / 2 } };
          }
          return { union: u, at: { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length } };
        })
        .filter((u): u is NonNullable<typeof u> => !!u),
    [view, positions],
  );

  const links = useMemo(() => {
    const out: { id: string; d: string; kind: "partner" | "child" | "pet"; color: string; gen: number }[] = [];
    for (const { union, at } of unions) {
      for (const pid of union.partners) {
        const p = positions.get(pid);
        if (!p) continue;
        out.push({ id: partnerLinkId(pid, union.id), d: `M${p.x},${p.y} L${at.x},${at.y}`, kind: "partner", color: "", gen: at.y / LAYOUT.row });
      }
      for (const cid of union.children) {
        const c = positions.get(cid);
        if (c) out.push({ id: childLinkId(union.id, cid), d: curve(at, c), kind: "child", color: colorOf(cid), gen: at.y / LAYOUT.row });
      }
    }
    for (const p of view.people.values()) {
      const owner = p.ownerId && positions.get(p.ownerId);
      const me = positions.get(p.id);
      if (owner && me) out.push({ id: petLinkId(p.id), d: curve(owner, me), kind: "pet", color: colorOf(p.id), gen: owner.y / LAYOUT.row });
    }
    return out;
  }, [unions, positions, view, colorOf]);

  const rows = useMemo(() => {
    const ys = [...new Set([...positions.values()].map((p) => Math.round(p.y / LAYOUT.row)))].sort((a, b) => a - b);
    const xs = [...positions.values()].map((p) => p.x);
    return { ys, minX: Math.min(...xs) - 260, maxX: Math.max(...xs) + 260 };
  }, [positions]);

  const localPoint = (clientX: number, clientY: number) => {
    const rect = stageRef.current!.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stageRef.current?.setPointerCapture(e.pointerId);
    onInteract();
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      gesture.current = null;
      return;
    }
    const target = e.target as Element;
    const nodeId = target.closest<SVGGElement>("[data-id]")?.dataset.id;
    const stubKey = target.closest<SVGGElement>("[data-stub]")?.dataset.stub;
    gesture.current = {
      id: nodeId,
      stub: stubKey ? view.stubs.find((s) => `${s.personId}:${s.link.branchId}` === stubKey) : undefined,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      camera.panBy(mid.x - pinch.current.mid.x, mid.y - pinch.current.mid.y);
      const local = localPoint(mid.x, mid.y);
      camera.zoomAt(local.x, local.y, dist / pinch.current.dist);
      pinch.current = { dist, mid };
      return;
    }
    const g = gesture.current;
    if (!g) {
      if (e.pointerType === "mouse") {
        const id = (e.target as Element).closest<SVGGElement>("[data-id]")?.dataset.id ?? null;
        if (id !== hoverId) setHoverId(id);
      }
      return;
    }
    if (!g.moved && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) > 6) {
      g.moved = true;
      setGrabbing(true);
      setHoverId(null);
    }
    if (!g.moved) return;
    const dx = e.clientX - g.lastX;
    const dy = e.clientY - g.lastY;
    g.lastX = e.clientX;
    g.lastY = e.clientY;
    if (g.id) {
      const p = positions.get(g.id);
      const k = camera.cam.current.k;
      if (p) onDrag(g.id, p.x + dx / k, p.y + dy / k);
    } else camera.panBy(dx, dy);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    const g = gesture.current;
    gesture.current = null;
    setGrabbing(false);
    if (!g) return;
    if (g.id && g.moved) onDrop(g.id);
    else if (g.id) onSelect(g.id);
    else if (g.stub && !g.moved) onStub(g.stub);
    else if (!g.moved) onSelect(null);
  };

  const onWheel = (e: React.WheelEvent) => {
    onInteract();
    const zoom = e.ctrlKey || e.metaKey || e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY));
    if (zoom) {
      const p = localPoint(e.clientX, e.clientY);
      camera.zoomAt(p.x, p.y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)));
    } else camera.panBy(-e.deltaX, -e.deltaY);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const target = e.target as Element;
    const id = target.closest<SVGGElement>("[data-id]")?.dataset.id;
    const stubKey = target.closest<SVGGElement>("[data-stub]")?.dataset.stub;
    if (id) {
      e.preventDefault();
      onSelect(id);
    } else if (stubKey) {
      e.preventDefault();
      const stub = view.stubs.find((s) => `${s.personId}:${s.link.branchId}` === stubKey);
      if (stub) onStub(stub);
    }
  };

  const delayFor = (y: number, i: number) => (intro ? Math.round(y / LAYOUT.row) * 280 + (i % 6) * 45 : 0);
  const people = [...view.people.values()].filter((p) => positions.has(p.id)).sort((a, b) => positions.get(a.id)!.y - positions.get(b.id)!.y);
  const stageClass = [styles.stage, grabbing ? styles.grabbing : "", active ? styles.dim : ""].join(" ");

  return (
    <div
      ref={stageRef}
      className={stageClass}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => setHoverId(null)}
      onWheel={onWheel}
      onKeyDown={onKeyDown}
      data-testid="canvas"
    >
      <svg className={styles.svg} role="application" aria-label="Family tree canvas">
        <defs>
          <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.4" className={styles.dot} />
          </pattern>
          <linearGradient id="shade" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".22" />
            <stop offset="1" stopColor="#000" stopOpacity=".28" />
          </linearGradient>
        </defs>
        <g ref={worldRef}>
          <rect className={styles.dots} x={-8000} y={-8000} width={20000} height={20000} />
          <g>
            {rows.ys.map((r, i) => (
              <g key={r}>
                {i % 2 === 0 && <rect className={styles.band} x={rows.minX} y={r * LAYOUT.row - 100} width={rows.maxX - rows.minX} height={200} rx={28} />}
                <text className={styles.bandLabel} x={rows.minX + 24} y={r * LAYOUT.row + 4}>
                  GEN {i + 1}
                </text>
              </g>
            ))}
          </g>
          <g>
            {links.map((l) => (
              <path
                key={l.id}
                d={l.d}
                pathLength={l.kind === "child" ? 1 : undefined}
                className={[styles.link, styles[l.kind], l.color, active?.links.has(l.id) ? styles.lit : ""].join(" ")}
                style={intro ? { animationDelay: `${Math.round(l.gen) * 280 + 250}ms` } : undefined}
              />
            ))}
          </g>
          {pathing && highlight && (
            <g>
              {links
                .filter((l) => highlight.links.has(l.id))
                .map((l) => (
                  <path key={l.id} d={l.d} className={`${styles.flow} ${l.color || "s-core"}`} />
                ))}
            </g>
          )}
          <g>
            {unions
              .filter((u) => u.union.partners.length > 1)
              .map(({ union, at }) => (
                <g
                  key={union.id}
                  className={`${styles.union} ${active && union.partners.some((p) => active.links.has(partnerLinkId(p, union.id))) ? styles.lit : ""}`}
                  transform={`translate(${at.x},${at.y})`}
                >
                  <circle r={12} />
                  <path d={HEART} />
                </g>
              ))}
          </g>
          <g className={styles.stubs}>
            {view.stubs.map((stub) => {
              const p = positions.get(stub.personId);
              if (!p) return null;
              const up = stub.link.direction === "up";
              const text = `🔒 ${stub.link.branchName} · private`;
              const w = text.length * 6.3 + 30;
              return (
                <g
                  key={`${stub.personId}:${stub.link.branchId}`}
                  className={styles.stub}
                  transform={`translate(${p.x},${p.y + (up ? -118 : 128)})`}
                  data-stub={`${stub.personId}:${stub.link.branchId}`}
                  tabIndex={0}
                  role="button"
                  aria-label={`${stub.link.branchName} is private. Ask for access.`}
                >
                  <line x1={0} y1={up ? 14 : -14} x2={0} y2={up ? 78 : -32} />
                  <rect x={-w / 2} y={-14} width={w} height={28} rx={14} />
                  <text textAnchor="middle" dy=".35em">
                    {text}
                  </text>
                </g>
              );
            })}
          </g>
          <g>
            {people.map((p, i) => {
              const pos = positions.get(p.id)!;
              const d = describeId(p.id);
              const isMe = p.id === persp;
              return (
                <PersonNode
                  key={p.id}
                  person={p}
                  x={pos.x}
                  y={pos.y}
                  label={isMe ? "" : d.label}
                  ariaLabel={`${p.name}, ${isMe ? "you" : d.term}${p.access === "limited" ? ", private branch" : ""}`}
                  color={colorOf(p.id)}
                  isMe={isMe}
                  selected={selectedId === p.id}
                  lit={!!active?.nodes.has(p.id)}
                  delay={delayFor(pos.y, i)}
                />
              );
            })}
          </g>
        </g>
      </svg>
    </div>
  );
});
