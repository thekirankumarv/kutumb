"use client";

import { useMemo, useState } from "react";
import { DEMO_ACCOUNTS } from "@/lib/model/sample";
import { DemoRepository, DemoStore } from "@/lib/repo/demo";
import { ToastProvider, useToast } from "./Toasts";
import { Workspace } from "./Workspace";

const VERB = { owner: "owns", editor: "can edit", viewer: "can view" } as const;

export function DemoApp() {
  return (
    <ToastProvider>
      <Demo />
    </ToastProvider>
  );
}

function Demo() {
  const notify = useToast();
  const [store] = useState(() => new DemoStore());
  const [accountId, setAccountId] = useState("arjun");
  const repo = useMemo(() => new DemoRepository(store, accountId), [store, accountId]);

  const switchTo = (id: string) => {
    setAccountId(id);
    const account = store.account(id);
    const parts = [...store.docs.values()].map((doc) => {
      const role = account.access[doc.id];
      const name = doc.name.replace(" family", "");
      return role ? `${VERB[role]} ${name}` : `can’t see ${name}`;
    });
    notify(`${account.name.split(" ")[0]} ${parts.join(" · ")}`);
  };

  return <Workspace key={accountId} repo={repo} accounts={DEMO_ACCOUNTS.map((a) => ({ id: a.id, label: a.label }))} onAccount={switchTo} />;
}
