import { MutationError, newId } from "@/lib/model/mutations";
import { DEMO_ACCOUNTS, sampleDocs, sampleSuggestions, type DemoAccount } from "@/lib/model/sample";
import type { Branch, BranchDoc, Member, Role, Suggestion, WorkspaceData } from "@/lib/model/types";
import type { Repository, SuggestInput } from "./types";

export class DemoStore {
  docs: Map<string, BranchDoc>;
  accounts: DemoAccount[];
  owners: Map<string, string>;
  pending: Suggestion[];

  constructor() {
    const docs = sampleDocs();
    this.docs = new Map(docs.map((d) => [d.id, d]));
    this.accounts = DEMO_ACCOUNTS.map((a) => ({ ...a, access: { ...a.access } }));
    this.owners = new Map(docs.map((d) => [d.id, this.accounts.find((a) => a.access[d.id] === "owner")!.id]));
    this.pending = sampleSuggestions(docs);
  }

  account(id: string) {
    const account = this.accounts.find((a) => a.id === id);
    if (!account) throw new MutationError("Unknown account.");
    return account;
  }
}

const clone = <T>(value: T): T => structuredClone(value);

export class DemoRepository implements Repository {
  readonly mode = "demo" as const;

  constructor(
    private store: DemoStore,
    readonly accountId: string,
  ) {}

  private get me() {
    return this.store.account(this.accountId);
  }

  private role(branchId: string): Role | undefined {
    return this.me.access[branchId];
  }

  private requireRole(branchId: string, roles: Role[]) {
    const role = this.role(branchId);
    if (!role || !roles.includes(role)) throw new MutationError("You don’t have permission to change this branch.");
  }

  private branch(id: string): Branch {
    const ownerId = this.store.owners.get(id)!;
    return { doc: clone(this.store.docs.get(id)!), role: this.role(id)!, ownerName: this.store.account(ownerId).name };
  }

  async load(): Promise<WorkspaceData> {
    const me = this.me;
    const branches = [...this.store.docs.keys()].filter((id) => me.access[id]).map((id) => this.branch(id));
    return { account: { id: me.id, name: me.name, email: me.email }, me: me.id, branches };
  }

  async update(branchId: string, change: (doc: BranchDoc) => BranchDoc) {
    this.requireRole(branchId, ["owner", "editor"]);
    const next = change(clone(this.store.docs.get(branchId)!));
    this.store.docs.set(branchId, next);
    return clone(next);
  }

  async createBranch(build: (id: string) => BranchDoc, copyAccessFrom?: string) {
    const doc = build(newId());
    this.store.docs.set(doc.id, doc);
    this.store.owners.set(doc.id, this.accountId);
    for (const account of this.store.accounts) {
      const inherited = copyAccessFrom ? account.access[copyAccessFrom] : undefined;
      if (account.id === this.accountId) account.access[doc.id] = "owner";
      else if (inherited) account.access[doc.id] = inherited === "owner" ? "editor" : inherited;
    }
    return this.branch(doc.id);
  }

  async discard(branchId: string) {
    this.store.docs.delete(branchId);
    this.store.owners.delete(branchId);
    for (const account of this.store.accounts) delete account.access[branchId];
  }

  async setMe() {}

  async members(branchId: string): Promise<Member[]> {
    return this.store.accounts
      .filter((a) => a.access[branchId])
      .map((a) => ({ email: a.email, name: a.name, role: a.access[branchId] }))
      .sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner"));
  }

  async nonMembers(branchId: string): Promise<Member[]> {
    return this.store.accounts.filter((a) => !a.access[branchId]).map((a) => ({ email: a.email, name: a.name, role: "viewer" }));
  }

  async setMember(branchId: string, email: string, role: Role | null) {
    this.requireRole(branchId, ["owner"]);
    const account = this.store.accounts.find((a) => a.email === email.trim().toLowerCase());
    if (!account) throw new MutationError("The demo can only share with the four sample relatives. Sign in with Google to invite real people.");
    if (account.access[branchId] === "owner") throw new MutationError("The owner’s access can’t be changed.");
    if (role) account.access[branchId] = role;
    else delete account.access[branchId];
  }

  async suggestions() {
    return clone(this.store.pending.filter((s) => s.by === this.accountId || this.store.owners.get(s.branchId) === this.accountId));
  }

  async suggest({ branchId, personId, changes }: SuggestInput) {
    if (!this.role(branchId)) throw new MutationError("You can’t see this branch.");
    this.store.pending.push({ id: newId(), type: "edit", branchId, by: this.accountId, byName: this.me.name, personId, changes, status: "pending" });
  }

  async resolve(suggestion: Suggestion, approve: boolean) {
    this.requireRole(suggestion.branchId, ["owner"]);
    const stored = this.store.pending.find((s) => s.id === suggestion.id);
    if (!stored) return;
    stored.status = approve ? "approved" : "declined";
    if (approve && stored.type === "access") this.store.account(stored.by).access[stored.branchId] = "viewer";
  }

  async requestAccess(branchId: string) {
    const exists = this.store.pending.some((s) => s.type === "access" && s.by === this.accountId && s.branchId === branchId && s.status === "pending");
    if (!exists) this.store.pending.push({ id: newId(), type: "access", branchId, by: this.accountId, byName: this.me.name, status: "pending" });
    return null;
  }
}
