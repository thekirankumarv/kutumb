"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { BLANK_FIELDS, familyName, newId, noted } from "@/lib/model/mutations";
import type { BranchDoc, Gender } from "@/lib/model/types";
import { GoogleSession, googleConfig, isGoogleConfigured, pickSharedFiles, rememberAccount, rememberedAccount } from "@/lib/repo/drive/google";
import { DriveRepository } from "@/lib/repo/drive/repository";
import { COFFEE } from "@/lib/site";
import { Logo } from "../Logo";
import styles from "./DriveApp.module.css";
import { ToastProvider, useToast } from "./Toasts";
import { errorMessage } from "./useWorkspace";
import { Workspace } from "./Workspace";

const appUrl = () => window.location.origin;
const noop = () => () => {};
const useMounted = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

export function DriveApp({ openId }: { openId?: string }) {
  return (
    <ToastProvider>
      <Drive openId={openId} />
    </ToastProvider>
  );
}

function Drive({ openId }: { openId?: string }) {
  const mounted = useMounted();
  return mounted ? <SignedInGate openId={openId} /> : <div className={styles.gate} aria-busy="true" />;
}

function SignedInGate({ openId }: { openId?: string }) {
  const notify = useToast();
  const [session] = useState(() => new GoogleSession());
  const [signedIn, setSignedIn] = useState(() => session.signedIn);
  const [pendingOpen, setPendingOpen] = useState(openId);
  const [generation, setGeneration] = useState(0);
  const [busy, setBusy] = useState(false);
  const repo = useMemo(() => {
    if (!signedIn) return null;
    const r = new DriveRepository(session.getToken, appUrl());
    r.onAccount = rememberAccount;
    return r;
  }, [session, signedIn]);
  const [known] = useState(rememberedAccount);

  const signIn = async (another = false) => {
    setBusy(true);
    try {
      await (known && !another ? session.signIn("", known.email) : session.signIn("select_account", null));
      setSignedIn(true);
    } catch (e) {
      notify(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const signOut = () => {
    session.signOut();
    setSignedIn(false);
  };

  const openShared = useCallback(
    async (ids: string[] = []) => {
      try {
        const picked = await pickSharedFiles(await session.getToken(), ids);
        setPendingOpen(undefined);
        if (picked.length) {
          notify(picked.length === 1 ? "Branch added to your tree" : `${picked.length} branches added to your tree`);
          setGeneration((g) => g + 1);
        }
      } catch (e) {
        notify(errorMessage(e));
      }
    },
    [session, notify],
  );

  if (!isGoogleConfigured()) {
    return (
      <Gate title="Google sign-in isn’t set up on this site yet">
        <p>
          This copy of Kutumb has no Google client ID, so it can’t save to Google Drive. The demo works without it. If you run this site, add the environment
          variables described in the README.
        </p>
        <Link className="btn primary lg" href="/demo">
          Open the demo
        </Link>
      </Gate>
    );
  }

  if (!signedIn || !repo) {
    return (
      <Gate
        title={
          pendingOpen
            ? "A family branch was shared with you"
            : known
              ? `Welcome back, ${known.name.split(" ")[0] || "again"}`
              : "Your family tree, saved in your own Google Drive"
        }
      >
        <p>
          Kutumb keeps each family branch as a file in its owner’s Google Drive. It only sees files it creates or that you pick, and there’s no database or
          account to manage.
        </p>
        {known ? (
          <>
            <button className="btn primary lg" onClick={() => signIn()} disabled={busy}>
              Continue as {known.name.split(" ")[0] || known.email}
            </button>
            <button className={styles.alt} onClick={() => signIn(true)} disabled={busy}>
              Use a different Google account
            </button>
          </>
        ) : (
          <button className="btn primary lg" onClick={() => signIn()} disabled={busy}>
            Continue with Google
          </button>
        )}
        <Link className={styles.alt} href="/demo">
          Or explore the demo family first
        </Link>
      </Gate>
    );
  }

  if (pendingOpen) {
    return (
      <Gate title="Open the shared branch">
        <p>Google asks you to confirm the file once, so Kutumb can read it. Pick it in the next window and it joins your tree.</p>
        <button className="btn primary lg" onClick={() => openShared([pendingOpen])}>
          Pick the shared branch
        </button>
        <button className={styles.alt} onClick={() => setPendingOpen(undefined)}>
          Skip for now
        </button>
      </Gate>
    );
  }

  const backup = async () => {
    try {
      const data = await repo.load();
      const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), branches: data.branches.map((b) => b.doc) }, null, 2)], {
        type: "application/json",
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `kutumb-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (e) {
      notify(errorMessage(e));
    }
  };

  const accountMenu = <AccountMenu onAddShared={() => openShared()} onBackup={backup} onSignOut={signOut} />;

  return (
    <Workspace
      key={generation}
      repo={repo}
      accountSlot={accountMenu}
      empty={() => <Onboarding repo={repo} onDone={() => setGeneration((g) => g + 1)} onAddShared={() => openShared()} onSignOut={signOut} />}
    />
  );
}

function Gate({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className={styles.gate}>
      <Link href="/" aria-label="Kutumb home">
        <Logo />
      </Link>
      <div className={`${styles.box} comic`}>
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  );
}

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
}

// Chrome and Edge offer this event when the site can be installed as an app; Safari uses Share → Add to Home Screen instead.
// It often fires before the menu mounts, so catch it as soon as this module loads.
let deferredInstall: InstallPrompt | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstall = e as InstallPrompt;
  });
}

function useInstallPrompt() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(() => deferredInstall);
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    const onInstalled = () => {
      deferredInstall = null;
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return prompt;
}

function AccountMenu({ onAddShared, onBackup, onSignOut }: { onAddShared(): void; onBackup(): void; onSignOut(): void }) {
  const [open, setOpen] = useState(false);
  const install = useInstallPrompt();
  return (
    <div className={styles.account}>
      <button className="btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        Account ▾
      </button>
      {open && (
        <div className={`${styles.menu} comic`} role="menu" onClick={() => setOpen(false)}>
          {install && (
            <button role="menuitem" onClick={() => install.prompt()}>
              Install Kutumb as an app
            </button>
          )}
          <button role="menuitem" onClick={onAddShared}>
            Open or re-link a branch file
          </button>
          <button role="menuitem" onClick={onBackup}>
            Download backup
          </button>
          <a role="menuitem" href={COFFEE} target="_blank" rel="noopener noreferrer">
            Buy me a coffee
          </a>
          <button role="menuitem" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function Onboarding({ repo, onDone, onAddShared, onSignOut }: { repo: DriveRepository; onDone(): void; onAddShared(): void; onSignOut(): void }) {
  const notify = useToast();
  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender>("m");
  const [dob, setDob] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("India");
  const [busy, setBusy] = useState(false);

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      notify("Enter your name to start.");
      return;
    }
    setBusy(true);
    try {
      const personId = newId();
      const branchName = familyName(name);
      const data = await repo.load();
      await repo.createBranch((id): BranchDoc =>
        noted(
          {
            version: 1,
            id,
            name: branchName,
            color: "b1",
            people: [{ ...BLANK_FIELDS, id: personId, kind: "human", name: name.trim(), gender, dob, city, country }],
            unions: [],
            refs: [],
            links: [],
            log: [],
          },
          data.account.name,
          `started the ${branchName} branch`,
        ),
      );
      await repo.setMe(personId);
      onDone();
    } catch (err) {
      notify(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Gate title="Start your family tree">
      <p>Begin with yourself. Then add parents, a partner, children and pets from your card, one person at a time.</p>
      <form className={styles.form} onSubmit={start}>
        <label className="field">
          Your full name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Arjun Sharma" autoFocus />
        </label>
        <div className={styles.radios} role="radiogroup" aria-label="Gender">
          {(
            [
              ["m", "Male"],
              ["f", "Female"],
              ["o", "Other"],
            ] as const
          ).map(([value, text]) => (
            <label key={value}>
              <input type="radio" name="gender" checked={gender === value} onChange={() => setGender(value)} />
              {text}
            </label>
          ))}
        </div>
        <div className={styles.row}>
          <label className="field">
            Date of birth
            <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
          </label>
          <label className="field">
            City
            <input value={city} onChange={(e) => setCity(e.target.value)} />
          </label>
          <label className="field">
            Country
            <input value={country} onChange={(e) => setCountry(e.target.value)} />
          </label>
        </div>
        <button className="btn primary lg" disabled={busy}>
          {busy ? "Creating…" : `Create the ${familyName(name || "Your")} branch`}
        </button>
      </form>
      <div className={styles.links}>
        <button className={styles.alt} onClick={onAddShared}>
          Someone shared a branch with me
        </button>
        <button className={styles.alt} onClick={onSignOut}>
          Sign out
        </button>
      </div>
      {!googleConfig.apiKey && <p className={styles.note}>Opening shared branches needs the Google Picker key to be configured.</p>}
    </Gate>
  );
}
