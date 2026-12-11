import { year } from "./dates";
import type { TreeView } from "./view";

export interface Point {
  x: number;
  y: number;
}

export interface LayoutOptions {
  row: number;
  partnerGap: number;
  blockGap: number;
  componentGap: number;
}

export const LAYOUT: LayoutOptions = { row: 220, partnerGap: 150, blockGap: 170, componentGap: 280 };

interface Family {
  id: string;
  partners: string[];
  children: string[];
}

interface Block {
  members: string[];
  center: number;
  via?: string;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function autoLayout(view: TreeView, options: LayoutOptions = LAYOUT): Map<string, Point> {
  const ids = [...view.people.keys()];
  const families: Family[] = view.unions.map((u) => ({ id: u.id, partners: u.partners, children: u.children }));
  for (const p of view.people.values()) {
    if (p.ownerId && view.people.has(p.ownerId)) families.push({ id: `pet:${p.id}`, partners: [p.ownerId], children: [p.id] });
  }

  const asPartner = new Map<string, Family[]>();
  const asChild = new Map<string, Family[]>();
  for (const f of families) {
    for (const p of f.partners) asPartner.set(p, [...(asPartner.get(p) ?? []), f]);
    for (const c of f.children) asChild.set(c, [...(asChild.get(c) ?? []), f]);
  }

  const dob = (id: string) => (year(view.people.get(id)?.dob ?? "") ? view.people.get(id)!.dob : "9999");
  const byAge = (a: string, b: string) => dob(a).localeCompare(dob(b));

  const result = new Map<string, Point>();
  const gen = new Map<string, number>();
  let cursor = 0;

  for (const start of ids) {
    if (gen.has(start)) continue;
    const component = assignGenerations(start, gen, asPartner, asChild);
    const placed = layoutComponent(component, families, gen, asPartner, asChild, byAge, options);
    const xs = [...placed.values()];
    const shift = cursor - Math.min(...xs);
    for (const [id, x] of placed) result.set(id, { x: x + shift, y: gen.get(id)! * options.row });
    cursor = Math.max(...xs) + shift + options.componentGap;
  }
  return result;
}

function assignGenerations(start: string, gen: Map<string, number>, asPartner: Map<string, Family[]>, asChild: Map<string, Family[]>) {
  const component = [start];
  gen.set(start, 0);
  const queue = [start];
  const visit = (id: string, g: number) => {
    if (gen.has(id)) return;
    gen.set(id, g);
    component.push(id);
    queue.push(id);
  };
  while (queue.length) {
    const id = queue.shift()!;
    const g = gen.get(id)!;
    for (const f of asPartner.get(id) ?? []) {
      f.partners.forEach((p) => visit(p, g));
      f.children.forEach((c) => visit(c, g + 1));
    }
    for (const f of asChild.get(id) ?? []) {
      f.partners.forEach((p) => visit(p, g - 1));
      f.children.forEach((c) => visit(c, g));
    }
  }
  const min = Math.min(...component.map((id) => gen.get(id)!));
  for (const id of component) gen.set(id, gen.get(id)! - min);
  return component;
}

function layoutComponent(
  component: string[],
  families: Family[],
  gen: Map<string, number>,
  asPartner: Map<string, Family[]>,
  asChild: Map<string, Family[]>,
  byAge: (a: string, b: string) => number,
  o: LayoutOptions,
): Map<string, number> {
  const inComponent = new Set(component);
  const blockOf = new Map<string, Block>();
  for (const id of component) {
    if (blockOf.has(id)) continue;
    const members = partnerChain(id, asPartner, gen, inComponent);
    const block: Block = { members, center: 0 };
    members.forEach((m) => blockOf.set(m, block));
  }

  const depth = Math.max(...component.map((id) => gen.get(id)!));
  const layers: Block[][] = Array.from({ length: depth + 1 }, () => []);
  const roots = new Set<Block>();
  const visited = new Set<Block>();
  const visit = (block: Block, via?: string) => {
    if (visited.has(block)) return;
    visited.add(block);
    block.via = via;
    layers[gen.get(block.members[0])!].push(block);
    for (const m of block.members) {
      for (const f of asPartner.get(m) ?? []) [...f.children].sort(byAge).forEach((c) => visit(blockOf.get(c)!, f.id));
    }
  };
  for (const id of [...component].sort((a, b) => gen.get(a)! - gen.get(b)!)) {
    const block = blockOf.get(id)!;
    if (visited.has(block)) continue;
    roots.add(block);
    visit(block);
  }

  const x = new Map<string, number>();
  const halfWidth = (b: Block) => ((b.members.length - 1) * o.partnerGap) / 2;
  const placeMembers = (b: Block) => b.members.forEach((m, i) => x.set(m, b.center - halfWidth(b) + i * o.partnerGap));
  const familyCenter = (f: Family, of: "partners" | "children") => {
    const xs = f[of].filter((id) => x.has(id)).map((id) => x.get(id)!);
    return xs.length ? mean(xs) : undefined;
  };

  for (const layer of layers) {
    let left = 0;
    for (const b of layer) {
      b.center = left + halfWidth(b);
      left = b.center + halfWidth(b) + o.blockGap;
      placeMembers(b);
    }
  }

  const parentTarget = (m: string) => {
    const xs = (asChild.get(m) ?? []).map((f) => familyCenter(f, "partners")).filter((v): v is number => v !== undefined);
    return xs.length ? mean(xs) : undefined;
  };

  const desired = (b: Block, useParents: boolean, useChildren: boolean) => {
    const wants: number[] = [];
    b.members.forEach((m, i) => {
      const offset = -halfWidth(b) + i * o.partnerGap;
      if (useParents) {
        const t = parentTarget(m);
        if (t !== undefined) wants.push(t - offset);
      }
      if (useChildren) {
        for (const f of asPartner.get(m) ?? []) {
          if (!f.children.length) continue;
          const kids = familyCenter(f, "children");
          const here = familyCenter(f, "partners");
          if (kids !== undefined && here !== undefined) wants.push(b.center + (kids - here));
        }
      }
    });
    return wants.length ? mean(wants) : b.center;
  };

  const orient = (b: Block) => {
    if (b.members.length < 2) return;
    const cost = (members: string[]) =>
      members.reduce((sum, m, i) => {
        const t = parentTarget(m);
        return t === undefined ? sum : sum + Math.abs(b.center - halfWidth(b) + i * o.partnerGap - t);
      }, 0);
    const reversed = [...b.members].reverse();
    if (cost(reversed) < cost(b.members)) b.members = reversed;
    placeMembers(b);
  };

  const inLawTarget = (b: Block) => {
    const xs = b.members
      .filter((m) => !(asChild.get(m) ?? []).some((f) => f.id === b.via))
      .map(parentTarget)
      .filter((v): v is number => v !== undefined);
    return xs.length ? mean(xs) : undefined;
  };

  const orderSiblings = (run: Block[]) => {
    if (run.length < 2) return run;
    const center = mean(run.map((b) => b.center));
    const pulled = run.map((b) => ({ b, t: inLawTarget(b) }));
    const left = pulled.filter((p) => p.t !== undefined && p.t < center).sort((a, b) => a.t! - b.t!);
    const right = pulled.filter((p) => p.t !== undefined && p.t >= center).sort((a, b) => a.t! - b.t!);
    const rest = pulled.filter((p) => p.t === undefined);
    return [...left, ...rest, ...right].map((p) => p.b);
  };

  const familyById = new Map(families.map((f) => [f.id, f]));

  const reorder = (g: number, targets: Map<Block, number>) => {
    const runs = new Map<string | undefined, Block[]>();
    for (const b of layers[g].filter((x) => !roots.has(x))) runs.set(b.via, [...(runs.get(b.via) ?? []), b]);
    const runKey = (via: string | undefined, run: Block[]) => {
      const f = via ? familyById.get(via) : undefined;
      return (f && familyCenter(f, "partners")) ?? mean(run.map((b) => b.center));
    };
    const fixed = [...runs]
      .map(([via, run]) => ({ key: runKey(via, run), run: orderSiblings(run) }))
      .sort((a, b) => a.key - b.key)
      .flatMap((r) => r.run);
    const movable = layers[g].filter((b) => roots.has(b)).sort((a, b) => targets.get(a)! - targets.get(b)!);
    for (const b of movable) {
      const at = fixed.findIndex((f) => f.center > targets.get(b)!);
      fixed.splice(at === -1 ? fixed.length : at, 0, b);
    }
    layers[g] = fixed;
  };

  const relax = (g: number, useParents: boolean, useChildren: boolean, shuffle: boolean) => {
    const targets = new Map(layers[g].map((b) => [b, desired(b, useParents, useChildren)]));
    if (shuffle) reorder(g, targets);
    const layer = layers[g];
    const centers = resolveOverlaps(
      layer.map((b) => targets.get(b)!),
      layer.map(halfWidth),
      o.blockGap,
    );
    layer.forEach((b, i) => {
      b.center = centers[i];
      placeMembers(b);
    });
    layer.forEach(orient);
  };

  for (let pass = 0; pass < 6; pass++) {
    for (let g = 1; g <= depth; g++) relax(g, true, false, true);
    for (let g = depth - 1; g >= 0; g--) relax(g, false, true, true);
  }
  for (let pass = 0; pass < 12; pass++) {
    for (let g = 0; g <= depth; g++) relax(g, true, true, false);
  }

  return x;
}

function partnerChain(start: string, asPartner: Map<string, Family[]>, gen: Map<string, number>, inComponent: Set<string>) {
  const partnersOf = (id: string) =>
    (asPartner.get(id) ?? [])
      .filter((f) => !f.id.startsWith("pet:"))
      .flatMap((f) => f.partners)
      .filter((p) => p !== id && inComponent.has(p) && gen.get(p) === gen.get(id));
  const group = new Set([start]);
  const stack = [start];
  while (stack.length) {
    for (const p of partnersOf(stack.pop()!)) {
      if (!group.has(p)) {
        group.add(p);
        stack.push(p);
      }
    }
  }
  const end = [...group].find((id) => partnersOf(id).length <= 1) ?? start;
  const chain = [end];
  const seen = new Set(chain);
  let current = end;
  for (;;) {
    const next = partnersOf(current).find((p) => !seen.has(p));
    if (!next) break;
    chain.push(next);
    seen.add(next);
    current = next;
  }
  for (const id of group) if (!seen.has(id)) chain.push(id);
  return chain;
}

export function resolveOverlaps(desired: number[], halfWidths: number[], gap: number): number[] {
  const offsets = [0];
  for (let i = 1; i < desired.length; i++) offsets.push(offsets[i - 1] + halfWidths[i - 1] + halfWidths[i] + gap);
  const pools: { sum: number; count: number }[] = [];
  for (let i = 0; i < desired.length; i++) {
    pools.push({ sum: desired[i] - offsets[i], count: 1 });
    while (pools.length > 1) {
      const last = pools[pools.length - 1];
      const prev = pools[pools.length - 2];
      if (prev.sum / prev.count <= last.sum / last.count) break;
      pools.pop();
      prev.sum += last.sum;
      prev.count += last.count;
    }
  }
  const out: number[] = [];
  for (const pool of pools) for (let k = 0; k < pool.count; k++) out.push(pool.sum / pool.count + offsets[out.length]);
  return out;
}
