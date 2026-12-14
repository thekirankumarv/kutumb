"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { autoLayout, LAYOUT, type Point } from "@/lib/model/layout";
import type { TreeView } from "@/lib/model/view";

type Positions = Map<string, Point>;
const DURATION = 650;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

function readOverrides(key: string): Record<string, Point> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}");
  } catch {
    return {};
  }
}

function writeOverrides(key: string, value: Record<string, Point>) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function usePositions(view: TreeView, storageKey: string) {
  const layout = useMemo(() => autoLayout(view), [view]);
  const [overrides, setOverrides] = useState<Record<string, Point>>(() => readOverrides(storageKey));

  const target = useMemo(() => {
    const out: Positions = new Map(layout);
    for (const [id, p] of Object.entries(overrides)) if (out.has(id)) out.set(id, p);
    return out;
  }, [layout, overrides]);

  const [shown, setShown] = useState<Positions>(target);
  const shownRef = useRef(shown);
  const frame = useRef(0);
  const dragging = useRef(false);

  const commit = useCallback((next: Positions) => {
    shownRef.current = next;
    setShown(next);
  }, []);

  useEffect(() => {
    if (dragging.current) return;
    const from = shownRef.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const moving = [...target].some(([id, p]) => {
      const f = from.get(id);
      return f && (Math.abs(f.x - p.x) > 0.5 || Math.abs(f.y - p.y) > 0.5);
    });
    cancelAnimationFrame(frame.current);
    if (reduce || !moving) {
      commit(target);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = ease(Math.min(1, (now - start) / DURATION));
      const next: Positions = new Map();
      for (const [id, p] of target) {
        const f = from.get(id) ?? p;
        next.set(id, { x: f.x + (p.x - f.x) * t, y: f.y + (p.y - f.y) * t });
      }
      commit(next);
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [target, commit]);

  const drag = useCallback(
    (id: string, x: number, y: number) => {
      dragging.current = true;
      const next = new Map(shownRef.current);
      next.set(id, { x, y });
      commit(next);
    },
    [commit],
  );

  const drop = useCallback(
    (id: string) => {
      dragging.current = false;
      const p = shownRef.current.get(id);
      if (!p) return;
      const snapped = { x: p.x, y: Math.max(0, Math.round(p.y / LAYOUT.row)) * LAYOUT.row };
      setOverrides((o) => {
        const next = { ...o, [id]: snapped };
        writeOverrides(storageKey, next);
        return next;
      });
    },
    [storageKey],
  );

  const arrange = useCallback(() => {
    setOverrides({});
    writeOverrides(storageKey, {});
  }, [storageKey]);

  // shown lags target by one frame; fill in people added since, so the canvas never sees a person without a position
  const positions = useMemo(() => {
    if ([...target.keys()].every((id) => shown.has(id))) return shown;
    const merged: Positions = new Map(target);
    for (const [id, p] of shown) if (target.has(id)) merged.set(id, p);
    return merged;
  }, [shown, target]);

  return { positions, target, drag, drop, arrange, arranged: Object.keys(overrides).length === 0 };
}
