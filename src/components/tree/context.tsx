"use client";

import { createContext, useContext } from "react";
import type { Description, PathResult, Side, Terms } from "@/lib/model/kinship";
import type { Account } from "@/lib/model/types";
import type { TreeView } from "@/lib/model/view";

export type ColorBy = "side" | "branch";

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

export const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? name;
