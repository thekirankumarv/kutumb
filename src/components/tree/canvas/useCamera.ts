"use client";

import { useCallback, useEffect, useRef } from "react";
import type { Point } from "@/lib/model/layout";

export interface Camera {
  x: number;
  y: number;
  k: number;
}

export interface Insets {
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
}

const MIN = 0.25;
const MAX = 2.4;
const clampK = (k: number) => Math.min(MAX, Math.max(MIN, k));

export function useCamera(stage: React.RefObject<HTMLDivElement | null>, world: React.RefObject<SVGGElement | null>) {
  const cam = useRef<Camera>({ x: 0, y: 0, k: 1 });
  const goal = useRef<Camera | null>(null);
  const frame = useRef(0);

  const apply = useCallback(() => {
    const { x, y, k } = cam.current;
    world.current?.setAttribute("transform", `translate(${x},${y}) scale(${k})`);
  }, [world]);

  const animate = useCallback(() => {
    if (frame.current) return;
    const loop = () => {
      frame.current = 0;
      const target = goal.current;
      if (!target) return;
      const c = cam.current;
      let done = true;
      for (const key of ["x", "y", "k"] as const) {
        const d = target[key] - c[key];
        c[key] += d * 0.14;
        if (Math.abs(d) > (key === "k" ? 0.001 : 0.5)) done = false;
      }
      if (done) {
        cam.current = { ...target };
        goal.current = null;
      }
      apply();
      if (goal.current) frame.current = requestAnimationFrame(loop);
    };
    frame.current = requestAnimationFrame(loop);
  }, [apply]);

  const flyTo = useCallback(
    (target: Camera) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        cam.current = { ...target };
        goal.current = null;
        apply();
        return;
      }
      goal.current = target;
      animate();
    },
    [apply, animate],
  );

  const set = useCallback(
    (next: Camera) => {
      goal.current = null;
      cam.current = next;
      apply();
    },
    [apply],
  );

  const fitPoints = useCallback(
    (points: Point[], pad: Insets = {}, opts: { maxK?: number; instant?: boolean } = {}) => {
      const rect = stage.current?.getBoundingClientRect();
      if (!rect || !points.length) return;
      const left = pad.left ?? 0;
      const right = pad.right ?? 0;
      const top = pad.top ?? 0;
      const bottom = pad.bottom ?? 0;
      const xs = points.map((p) => p.x);
      const ys = points.map((p) => p.y);
      const minX = Math.min(...xs) - 120;
      const maxX = Math.max(...xs) + 120;
      const minY = Math.min(...ys) - 150;
      const maxY = Math.max(...ys) + 110;
      const w = Math.max(1, rect.width - left - right);
      const h = Math.max(1, rect.height - top - bottom);
      const k = clampK(Math.min(w / (maxX - minX), h / (maxY - minY), opts.maxK ?? 1.05));
      const target = { k, x: left + w / 2 - ((minX + maxX) / 2) * k, y: top + h / 2 - ((minY + maxY) / 2) * k };
      if (opts.instant) {
        const k0 = k * 0.82;
        set({ k: k0, x: left + w / 2 - ((minX + maxX) / 2) * k0, y: top + h / 2 - ((minY + maxY) / 2) * k0 });
      }
      flyTo(target);
    },
    [stage, flyTo, set],
  );

  const center = useCallback(
    (p: Point, pad: Insets = {}, k = Math.max(cam.current.k, 0.95)) => {
      const rect = stage.current?.getBoundingClientRect();
      if (!rect) return;
      const w = rect.width - (pad.left ?? 0) - (pad.right ?? 0);
      const h = rect.height - (pad.top ?? 0) - (pad.bottom ?? 0);
      flyTo({ k, x: (pad.left ?? 0) + w / 2 - p.x * k, y: (pad.top ?? 0) + h / 2 - p.y * k });
    },
    [stage, flyTo],
  );

  const zoomAt = useCallback(
    (mx: number, my: number, factor: number, animate = false) => {
      const c = goal.current ?? cam.current;
      const k = clampK(c.k * factor);
      const next = { k, x: mx - ((mx - c.x) * k) / c.k, y: my - ((my - c.y) * k) / c.k };
      if (animate) flyTo(next);
      else set(next);
    },
    [flyTo, set],
  );

  const zoomBy = useCallback(
    (factor: number) => {
      const rect = stage.current?.getBoundingClientRect();
      if (rect) zoomAt(rect.width / 2, rect.height / 2, factor, true);
    },
    [stage, zoomAt],
  );

  const panBy = useCallback(
    (dx: number, dy: number) => {
      const c = cam.current;
      set({ ...c, x: c.x + dx, y: c.y + dy });
    },
    [set],
  );

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [],
  );

  return { cam, flyTo, fitPoints, center, zoomAt, zoomBy, panBy };
}
