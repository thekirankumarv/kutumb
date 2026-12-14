import type { Branch, BranchDoc, Member, PersonFields, Role, Suggestion, WorkspaceData } from "@/lib/model/types";

export interface SuggestInput {
  branchId: string;
  personId: string;
  changes: Partial<PersonFields>;
}

export interface Repository {
  readonly mode: "demo" | "drive";
  load(): Promise<WorkspaceData>;
  update(branchId: string, change: (doc: BranchDoc) => BranchDoc): Promise<BranchDoc>;
  createBranch(build: (id: string) => BranchDoc, copyAccessFrom?: string): Promise<Branch>;
  discard(branchId: string): Promise<void>;
  rename?(branchId: string, name: string): Promise<void>;
  setMe(personId: string): Promise<void>;
  members(branchId: string): Promise<Member[]>;
  nonMembers?(branchId: string): Promise<Member[]>;
  setMember(branchId: string, email: string, role: Role | null): Promise<void>;
  suggestions(): Promise<Suggestion[]>;
  suggest(input: SuggestInput): Promise<void>;
  resolve(suggestion: Suggestion, approve: boolean): Promise<void>;
  requestAccess(branchId: string): Promise<string | null>;
}
