import { describe, expect, it } from "vitest";
import { editPerson, emptyDoc } from "@/lib/model/mutations";
import { sampleDocs } from "@/lib/model/sample";
import { DriveRepository, parseSuggestion } from "./repository";

interface FakeFile {
  id: string;
  name: string;
  content: unknown;
  owned: boolean;
  canEdit: boolean;
  appData?: boolean;
  folder?: boolean;
  permissions: { id: string; type: string; role: string; emailAddress: string; displayName: string }[];
  comments: { id: string; content: string; resolved: boolean; author: { displayName: string; me: boolean }; replies: { action: string; content: string }[] }[];
}

function fakeDrive(files: FakeFile[]) {
  const calls: string[] = [];
  let seq = 0;
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const fetcher = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    const method = init.method ?? "GET";
    const path = url.pathname.replace(/^\/(upload\/)?drive\/v3/, "");
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push(`${method} ${path}`);
    const parts = path.split("/").filter(Boolean);
    const file = files.find((f) => f.id === parts[1]);

    if (path === "/about") return json({ user: { displayName: "Arjun Sharma", emailAddress: "arjun@example.com", permissionId: "me1" } });
    if (path === "/files" && method === "GET") {
      const q = url.searchParams.get("q") ?? "";
      const appData = url.searchParams.get("spaces") === "appDataFolder";
      const list = files.filter(
        (f) => (appData ? f.appData : !f.appData) && (q.includes("folder") ? f.folder : q.includes("branch") ? !f.folder && !f.appData : true),
      );
      return json({
        files: list.map((f) => ({
          id: f.id,
          name: f.name,
          ownedByMe: f.owned,
          capabilities: { canEdit: f.canEdit, canComment: true },
          owners: [{ displayName: "Owner" }],
        })),
      });
    }
    if (path === "/files" && method === "POST") {
      const id = `new${++seq}`;
      files.push({
        id,
        name: body.name,
        content: null,
        owned: true,
        canEdit: true,
        appData: body.parents?.includes("appDataFolder"),
        folder: body.mimeType?.includes("folder"),
        permissions: [],
        comments: [],
      });
      return json({ id, name: body.name });
    }
    if (!file) return json({}, 404);
    if (parts.length === 2 && method === "GET") return json(file.content);
    if (parts.length === 2 && method === "PATCH") {
      file.content = body;
      return json({ id: file.id });
    }
    if (parts[2] === "permissions") {
      if (method === "GET") return json({ permissions: file.permissions });
      if (method === "POST") file.permissions.push({ id: `p${++seq}`, type: "user", role: body.role, emailAddress: body.emailAddress, displayName: "" });
      if (method === "PATCH") file.permissions.find((p) => p.id === parts[3])!.role = body.role;
      if (method === "DELETE") file.permissions = file.permissions.filter((p) => p.id !== parts[3]);
      return method === "DELETE" ? new Response(null, { status: 204 }) : json({});
    }
    if (parts[2] === "comments") {
      if (method === "GET") return json({ comments: file.comments });
      if (parts[4] === "replies") {
        const c = file.comments.find((x) => x.id === parts[3])!;
        c.resolved = true;
        c.replies.push(body);
        return json({ id: "r1" });
      }
      file.comments.push({ id: `c${++seq}`, content: body.content, resolved: false, author: { displayName: "Arjun Sharma", me: true }, replies: [] });
      return json({ id: `c${seq}` });
    }
    return json({}, 404);
  };
  return { fetcher: fetcher as typeof fetch, calls, files };
}

const [sharma, verma] = sampleDocs();
const fileOf = (doc: typeof sharma, owned: boolean, canEdit = owned): FakeFile => ({
  id: doc.id,
  name: `${doc.name}.kutumb.json`,
  content: doc,
  owned,
  canEdit,
  permissions: [{ id: "owner", type: "user", role: "owner", emailAddress: "arjun@example.com", displayName: "Arjun" }],
  comments: [],
});

const repoWith = (files: FakeFile[]) => {
  const drive = fakeDrive(files);
  return { repo: new DriveRepository(async () => "token", "https://kutumb.test", drive.fetcher), ...drive };
};

describe("DriveRepository", () => {
  it("loads branch files with roles from Drive capabilities", async () => {
    const { repo } = repoWith([fileOf(sharma, true), fileOf(verma, false)]);
    const data = await repo.load();
    expect(data.account).toEqual({ id: "me1", name: "Arjun Sharma", email: "arjun@example.com" });
    expect(data.branches.map((b) => [b.doc.id, b.role])).toEqual([
      ["sharma", "owner"],
      ["verma", "viewer"],
    ]);
    expect(data.me).toBeNull();
  });

  it("reads the latest file before writing so concurrent edits are kept", async () => {
    const files = [fileOf(sharma, true)];
    const { repo } = repoWith(files);
    await repo.load();
    (files[0].content as typeof sharma).people.find((p) => p.id === "isha")!.city = "Oxford";
    await repo.update("sharma", (doc) => editPerson(doc, "meena", { city: "Mumbai" }));
    const saved = files[0].content as typeof sharma;
    expect(saved.people.find((p) => p.id === "isha")!.city).toBe("Oxford");
    expect(saved.people.find((p) => p.id === "meena")!.city).toBe("Mumbai");
  });

  it("refuses to write to a branch shared as view only", async () => {
    const { repo } = repoWith([fileOf(verma, false)]);
    await repo.load();
    await expect(repo.update("verma", (d) => d)).rejects.toThrow(/view/);
  });

  it("creates a branch inside a Kutumb folder and copies who can see it", async () => {
    const source = fileOf(sharma, true);
    source.permissions.push({ id: "p9", type: "user", role: "commenter", emailAddress: "vikas@example.com", displayName: "Vikas" });
    const { repo, files } = repoWith([source]);
    await repo.load();
    const branch = await repo.createBranch((id) => emptyDoc(id, "Suresh’s family", "b5"), "sharma");
    const created = files.find((f) => f.id === branch.doc.id)!;
    expect(branch.role).toBe("owner");
    expect((created.content as { id: string }).id).toBe(created.id);
    expect(files.some((f) => f.folder)).toBe(true);
    expect(created.permissions).toEqual([expect.objectContaining({ emailAddress: "vikas@example.com", role: "commenter" })]);
  });

  it("maps editor and viewer to Drive writer and commenter", async () => {
    const { repo, files } = repoWith([fileOf(sharma, true)]);
    await repo.load();
    await repo.setMember("sharma", "kabir@example.com", "editor");
    expect(files[0].permissions.at(-1)).toMatchObject({ emailAddress: "kabir@example.com", role: "writer" });
    await repo.setMember("sharma", "kabir@example.com", "viewer");
    expect(files[0].permissions.at(-1)!.role).toBe("commenter");
    expect((await repo.members("sharma")).map((m) => m.role)).toEqual(["owner", "viewer"]);
    await repo.setMember("sharma", "kabir@example.com", null);
    expect(files[0].permissions).toHaveLength(1);
    await expect(repo.setMember("sharma", "arjun@example.com", null)).rejects.toThrow(/owner/);
  });

  it("sends suggestions as Drive comments and resolves them", async () => {
    const { repo, files } = repoWith([fileOf(sharma, true)]);
    await repo.load();
    await repo.suggest({ branchId: "sharma", personId: "meena", changes: { city: "Pune" } });
    const [pending] = await repo.suggestions();
    expect(pending).toMatchObject({ type: "edit", personId: "meena", changes: { city: "Pune" }, status: "pending", by: "me1" });
    await repo.resolve(pending, true);
    expect(files[0].comments[0].resolved).toBe(true);
    await expect(repo.suggest({ branchId: "sharma", personId: "meena", changes: { photo: "data:" } })).rejects.toThrow(/Photos/);
  });

  it("remembers which person is you in app data", async () => {
    const { repo } = repoWith([fileOf(sharma, true)]);
    await repo.setMe("arjun");
    expect((await repo.load()).me).toBe("arjun");
  });

  it("still loads the tree when app settings can't be read", async () => {
    const drive = fakeDrive([fileOf(sharma, true)]);
    const failing: typeof fetch = async (input, init) =>
      new URL(String(input)).searchParams.get("spaces") === "appDataFolder" ? new Response("{}", { status: 403 }) : drive.fetcher(input, init);
    const repo = new DriveRepository(async () => "token", "https://kutumb.test", failing);
    const data = await repo.load();
    expect(data.branches).toHaveLength(1);
    expect(data.me).toBeNull();
  });

  it("points access requests at Drive's own request page", async () => {
    const { repo } = repoWith([]);
    expect(await repo.requestAccess("abc")).toBe("https://drive.google.com/file/d/abc/view");
  });
});

describe("parseSuggestion", () => {
  it("ignores ordinary comments and reads verdicts", () => {
    expect(parseSuggestion({ id: "1", content: "nice photo" }, "b", "me")).toBeNull();
    const s = parseSuggestion(
      {
        id: "2",
        content: 'kutumb-suggestion:{"personId":"x","changes":{"city":"Goa"}}',
        resolved: true,
        author: { displayName: "Isha" },
        replies: [{ action: "resolve", content: "Declined in Kutumb" }],
      },
      "b",
      "me",
    );
    expect(s).toMatchObject({ by: "Isha", status: "declined" });
  });
});
