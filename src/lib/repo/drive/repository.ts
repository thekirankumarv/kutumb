import { cleanChanges, MutationError } from "@/lib/model/mutations";
import type { Branch, BranchDoc, Member, Role, Suggestion, WorkspaceData } from "@/lib/model/types";
import type { Repository, SuggestInput } from "../types";
import { DriveClient, type TokenSource } from "./api";

interface DriveFile {
  id: string;
  name: string;
  ownedByMe?: boolean;
  capabilities?: { canEdit?: boolean; canComment?: boolean };
  owners?: { displayName?: string; emailAddress?: string }[];
}

interface DrivePermission {
  id: string;
  type: string;
  role: string;
  emailAddress?: string;
  displayName?: string;
}

interface DriveComment {
  id: string;
  content: string;
  resolved?: boolean;
  author?: { displayName?: string; me?: boolean };
  replies?: { action?: string; content?: string }[];
}

const BRANCH_QUERY = "appProperties has { key='kutumb' and value='branch' } and trashed=false";
const FOLDER_QUERY = "appProperties has { key='kutumb' and value='folder' } and trashed=false";
const FILE_FIELDS = "id,name,ownedByMe,capabilities(canEdit,canComment),owners(displayName,emailAddress)";
const SUGGESTION_PREFIX = "kutumb-suggestion:";
const SETTINGS = "settings.json";

const fromDriveRole = (role: string): Role =>
  role === "owner" ? "owner" : role === "writer" || role === "organizer" || role === "fileOrganizer" ? "editor" : "viewer";
const toDriveRole = (role: Role) => (role === "editor" ? "writer" : "commenter");

export function isBranchDoc(value: unknown): value is BranchDoc {
  const doc = value as BranchDoc;
  return (
    !!doc &&
    doc.version === 1 &&
    Array.isArray(doc.people) &&
    Array.isArray(doc.unions) &&
    Array.isArray(doc.refs) &&
    Array.isArray(doc.links) &&
    Array.isArray(doc.log)
  );
}

export function parseSuggestion(comment: DriveComment, branchId: string, accountId: string): Suggestion | null {
  if (!comment.content.startsWith(SUGGESTION_PREFIX)) return null;
  try {
    const { personId, changes } = JSON.parse(comment.content.slice(SUGGESTION_PREFIX.length));
    if (typeof personId !== "string" || typeof changes !== "object") return null;
    const verdict = comment.replies?.find((r) => r.action === "resolve")?.content ?? "";
    const status = !comment.resolved ? "pending" : verdict.startsWith("Approved") ? "approved" : "declined";
    const byName = comment.author?.displayName ?? "A relative";
    return { id: comment.id, type: "edit", branchId, by: comment.author?.me ? accountId : byName, byName, personId, changes: cleanChanges(changes), status };
  } catch {
    return null;
  }
}

export class DriveRepository implements Repository {
  readonly mode = "drive" as const;
  private client: DriveClient;
  private files = new Map<string, DriveFile>();
  private accountId = "";
  private accountName = "";
  /** called after each load with the signed-in Google account */
  onAccount?: (account: { name: string; email: string }) => void;

  constructor(
    token: TokenSource,
    private appUrl: string,
    fetcher?: typeof fetch,
  ) {
    this.client = new DriveClient(token, fetcher);
  }

  private async readDoc(id: string) {
    const content = await this.client.get<unknown>(`/files/${id}`, { alt: "media" });
    const doc = typeof content === "string" ? JSON.parse(content) : content;
    if (!isBranchDoc(doc)) throw new MutationError("A branch file in your Drive isn’t a Kutumb tree.");
    return { ...doc, id };
  }

  private role(file: DriveFile): Role {
    if (file.ownedByMe) return "owner";
    return file.capabilities?.canEdit ? "editor" : "viewer";
  }

  private toBranch(file: DriveFile, doc: BranchDoc): Branch {
    return { doc, role: this.role(file), ownerName: file.owners?.[0]?.displayName ?? file.owners?.[0]?.emailAddress ?? "Owner" };
  }

  async load(): Promise<WorkspaceData> {
    const { user } = await this.client.get<{ user: { displayName: string; emailAddress: string; permissionId: string } }>("/about", {
      fields: "user(displayName,emailAddress,permissionId)",
    });
    this.accountId = user.permissionId;
    this.accountName = user.displayName;
    this.onAccount?.({ name: user.displayName, email: user.emailAddress });
    const { files } = await this.client.get<{ files: DriveFile[] }>("/files", { q: BRANCH_QUERY, fields: `files(${FILE_FIELDS})`, pageSize: "200" });
    this.files = new Map(files.map((f) => [f.id, f]));
    const loaded = await Promise.allSettled(files.map(async (f) => this.toBranch(f, await this.readDoc(f.id))));
    const branches = loaded.filter((r): r is PromiseFulfilledResult<Branch> => r.status === "fulfilled").map((r) => r.value);
    const settings = await this.readSettings();
    return { account: { id: user.permissionId, name: user.displayName, email: user.emailAddress }, me: settings?.me ?? null, branches };
  }

  async update(branchId: string, change: (doc: BranchDoc) => BranchDoc) {
    const file = this.files.get(branchId);
    if (file && this.role(file) === "viewer") throw new MutationError("You can only view this branch.");
    const next = change(await this.readDoc(branchId));
    await this.client.upload(branchId, next);
    return next;
  }

  async discard(branchId: string) {
    await this.client.send("PATCH", `/files/${branchId}`, { trashed: true });
    this.files.delete(branchId);
  }

  async rename(branchId: string, name: string) {
    await this.client.send("PATCH", `/files/${branchId}`, { name: `${name}.kutumb.json` });
    const file = this.files.get(branchId);
    if (file) this.files.set(branchId, { ...file, name: `${name}.kutumb.json` });
  }

  private async folder() {
    const { files } = await this.client.get<{ files: { id: string }[] }>("/files", { q: FOLDER_QUERY, fields: "files(id)" });
    if (files[0]) return files[0].id;
    const created = await this.client.send<{ id: string }>(
      "POST",
      "/files",
      { name: "Kutumb", mimeType: "application/vnd.google-apps.folder", appProperties: { kutumb: "folder" } },
      { fields: "id" },
    );
    return created.id;
  }

  async createBranch(build: (id: string) => BranchDoc, copyAccessFrom?: string) {
    const draft = build("draft");
    const parent = await this.folder();
    const file = await this.client.send<DriveFile>(
      "POST",
      "/files",
      { name: `${draft.name}.kutumb.json`, mimeType: "application/json", parents: [parent], appProperties: { kutumb: "branch" } },
      { fields: FILE_FIELDS },
    );
    const doc = build(file.id);
    await this.client.upload(file.id, doc);
    this.files.set(file.id, file);
    if (copyAccessFrom) {
      const perms = await this.permissions(copyAccessFrom);
      for (const p of perms) {
        if (p.type !== "user" || p.role === "owner" || !p.emailAddress) continue;
        await this.client.send(
          "POST",
          `/files/${file.id}/permissions`,
          { type: "user", role: p.role, emailAddress: p.emailAddress },
          { sendNotificationEmail: "false" },
        );
      }
    }
    return this.toBranch({ ...file, ownedByMe: true }, doc);
  }

  private async readSettings(): Promise<{ me?: string } | null> {
    try {
      const { files } = await this.client.get<{ files: { id: string }[] }>("/files", { spaces: "appDataFolder", q: `name='${SETTINGS}'`, fields: "files(id)" });
      if (!files[0]) return null;
      const content = await this.client.get<unknown>(`/files/${files[0].id}`, { alt: "media" });
      return typeof content === "string" ? JSON.parse(content) : (content as { me?: string });
    } catch {
      return null;
    }
  }

  async setMe(personId: string) {
    const { files } = await this.client.get<{ files: { id: string }[] }>("/files", { spaces: "appDataFolder", q: `name='${SETTINGS}'`, fields: "files(id)" });
    const id =
      files[0]?.id ??
      (await this.client.send<{ id: string }>("POST", "/files", { name: SETTINGS, parents: ["appDataFolder"], mimeType: "application/json" }, { fields: "id" }))
        .id;
    await this.client.upload(id, { me: personId });
  }

  private async permissions(fileId: string) {
    const { permissions } = await this.client.get<{ permissions: DrivePermission[] }>(`/files/${fileId}/permissions`, {
      fields: "permissions(id,type,role,emailAddress,displayName)",
    });
    return permissions;
  }

  async members(branchId: string): Promise<Member[]> {
    return (
      (await this.permissions(branchId))
        // Drive sometimes leaves out emailAddress (for example on pending invites); still list them by name
        .filter((p) => p.type === "user" && (p.emailAddress || p.displayName))
        .map((p) => ({ email: p.emailAddress ?? "", name: p.displayName ?? "", role: fromDriveRole(p.role) }))
        .sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner"))
    );
  }

  async setMember(branchId: string, email: string, role: Role | null) {
    if (role === "owner") throw new MutationError("Ownership can only be transferred from Google Drive.");
    const existing = (await this.permissions(branchId)).find((p) => p.emailAddress?.toLowerCase() === email.toLowerCase());
    if (existing?.role === "owner") throw new MutationError("The owner’s access can’t be changed.");
    if (!role) {
      if (existing) await this.client.send("DELETE", `/files/${branchId}/permissions/${existing.id}`);
      return;
    }
    if (existing) {
      await this.client.send("PATCH", `/files/${branchId}/permissions/${existing.id}`, { role: toDriveRole(role) });
      return;
    }
    const name = this.files.get(branchId)?.name.replace(/\.kutumb\.json$/, "") ?? "a family branch";
    await this.client.send(
      "POST",
      `/files/${branchId}/permissions`,
      { type: "user", role: toDriveRole(role), emailAddress: email },
      {
        sendNotificationEmail: "true",
        emailMessage: `${this.accountName} shared the ${name} branch of your family tree. Open it in Kutumb: ${this.appUrl}/tree?open=${branchId}`,
      },
    );
  }

  async suggestions() {
    const files = [...this.files].filter(([, file]) => file.capabilities?.canComment || file.ownedByMe);
    const lists = await Promise.all(
      files.map(([id]) =>
        this.client
          .get<{ comments: DriveComment[] }>(`/files/${id}/comments`, {
            fields: "comments(id,content,resolved,author(displayName,me),replies(action,content))",
            pageSize: "100",
          })
          .then(({ comments }) => comments.map((c) => parseSuggestion(c, id, this.accountId))),
      ),
    );
    return lists.flat().filter((s): s is Suggestion => !!s && (s.status === "pending" || s.by === this.accountId));
  }

  async suggest({ branchId, personId, changes }: SuggestInput) {
    if (changes.photo) throw new MutationError("Photos can’t be sent as suggestions yet. Ask the branch owner to add it.");
    await this.client.send(
      "POST",
      `/files/${branchId}/comments`,
      { content: `${SUGGESTION_PREFIX}${JSON.stringify({ personId, changes })}` },
      { fields: "id" },
    );
  }

  async resolve(suggestion: Suggestion, approve: boolean) {
    await this.client.send(
      "POST",
      `/files/${suggestion.branchId}/comments/${suggestion.id}/replies`,
      { action: "resolve", content: approve ? "Approved in Kutumb" : "Declined in Kutumb" },
      { fields: "id" },
    );
  }

  async requestAccess(branchId: string) {
    return `https://drive.google.com/file/d/${branchId}/view`;
  }
}
