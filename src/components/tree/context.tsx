"use client";

import { createContext, useContext } from "react";
import type { Description, PathResult, Side, Terms } from "@/lib/model/kinship";
import type { Account } from "@/lib/model/types";
import type { TreeView } from "@/lib/model/view";

export type ColorBy = "side" | "branch";
export type Scope = "close" | "all";

export interface TreeContextValue {
  view: TreeView;
  relations: Map<string, PathResult>;
  account: Account;
  me: string | null;
  persp: string | null;
  terms: Terms;
  colorBy: ColorBy;
  colorOf(id: string): string;
  sideOf(id: string): Side;
  describeId(id: string): Description;
  firstName(id: string): string;
}

export const TreeContext = createContext<TreeContextValue | null>(null);

export function useTree() {
  const value = useContext(TreeContext);
  if (!value) throw new Error("useTree must be used inside TreeContext");
  return value;
}

const TITLES = new Set(["dr", "mr", "mrs", "ms", "miss", "prof", "smt", "shri", "sri", "late"]);

const isTitleOrInitial = (word: string) => {
  const bare = word.replace(/\./g, "").toLowerCase();
  return word.endsWith(".") || bare.length <= 1 || TITLES.has(bare);
};

export const nameWords = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const kept = words.filter((w) => !isTitleOrInitial(w));
  return kept.length ? kept : words;
};

export const firstNameOf = (name: string) => nameWords(name)[0] ?? name;

export const UNKNOWN = "Unknown";
export const isUnknown = (name: string) => /^(unknown|\?+)$/i.test(name.trim());
