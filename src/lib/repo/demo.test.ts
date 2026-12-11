import { describe, expect, it } from "vitest";
import { editPerson } from "@/lib/model/mutations";
import { buildView } from "@/lib/model/view";
import { DemoRepository, DemoStore } from "./demo";

describe("DemoRepository", () => {
  it("shows each relative only the branches shared with them", async () => {
    const store = new DemoStore();
    const kabir = await new DemoRepository(store, "kabir").load();
    expect(kabir.branches.map((b) => [b.doc.id, b.role])).toEqual([
      ["sharma", "editor"],
      ["verma", "viewer"],
      ["kulkarni", "owner"],
    ]);
    const view = buildView(kabir.branches);
    expect(view.people.has("venkat")).toBe(false);
    expect(view.stubs.map((s) => s.link.branchName)).toEqual(["Iyer family"]);
  });

  it("blocks viewers from writing and lets editors write", async () => {
    const store = new DemoStore();
    await expect(new DemoRepository(store, "vikas").update("sharma", (d) => d)).rejects.toThrow(/permission/);
    const doc = await new DemoRepository(store, "kabir").update("sharma", (d) => editPerson(d, "meena", { city: "Jaipur" }));
    expect(doc.people.find((p) => p.id === "meena")!.city).toBe("Jaipur");
    const seenByArjun = await new DemoRepository(store, "arjun").load();
    expect(seenByArjun.branches[0].doc.people.find((p) => p.id === "meena")!.city).toBe("Jaipur");
  });

  it("routes access requests to the branch owner", async () => {
    const store = new DemoStore();
    await new DemoRepository(store, "kabir").requestAccess("iyer");
    const priya = new DemoRepository(store, "priya");
    const request = (await priya.suggestions()).find((s) => s.type === "access")!;
    expect(request).toMatchObject({ by: "kabir", branchId: "iyer" });
    await priya.resolve(request, true);
    const kabir = await new DemoRepository(store, "kabir").load();
    expect(kabir.branches.find((b) => b.doc.id === "iyer")?.role).toBe("viewer");
  });

  it("only lets owners manage members", async () => {
    const store = new DemoStore();
    await expect(new DemoRepository(store, "kabir").setMember("sharma", "vikas@example.com", "editor")).rejects.toThrow();
    const arjun = new DemoRepository(store, "arjun");
    await arjun.setMember("sharma", "vikas@example.com", "editor");
    expect((await arjun.members("sharma")).find((m) => m.email === "vikas@example.com")?.role).toBe("editor");
    await arjun.setMember("sharma", "vikas@example.com", null);
    expect((await arjun.members("sharma")).some((m) => m.email === "vikas@example.com")).toBe(false);
    await expect(arjun.setMember("sharma", "stranger@example.com", "viewer")).rejects.toThrow(/sample relatives/);
  });

  it("gives a new branch the same audience as the one it came from", async () => {
    const store = new DemoStore();
    const arjun = new DemoRepository(store, "arjun");
    const created = await arjun.createBranch((id) => ({ ...store.docs.get("sharma")!, id, name: "Split" }), "sharma");
    expect(created.role).toBe("owner");
    expect(store.account("vikas").access[created.doc.id]).toBe("viewer");
    expect(store.account("kabir").access[created.doc.id]).toBe("editor");
  });
});
