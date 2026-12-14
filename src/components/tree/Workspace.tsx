"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { shrinkImage } from "@/lib/image";
import { describe, findPath, isNear, pathLinks, relationsFrom, sideOf, type Terms } from "@/lib/model/kinship";
import { BLANK_FIELDS, rootsOf, subtreeOf, trashBlockers } from "@/lib/model/mutations";
import type { PersonFields, Relation } from "@/lib/model/types";
import { childOrder, nearView, type TreeView, type ViewPerson } from "@/lib/model/view";
import type { Repository } from "@/lib/repo/types";
import { ActivityPanel, pendingForOwner, type ActivityTab } from "./ActivityPanel";
import { Canvas, type CanvasHandle, type Highlight } from "./canvas/Canvas";
import type { Insets } from "./canvas/useCamera";
import { usePositions } from "./canvas/usePositions";
import { firstNameOf, TreeContext, type ColorBy, type Scope, type TreeContextValue } from "./context";
import { Dock } from "./Dock";
import floating from "./Floating.module.css";
import { PersonForm, type FormMode } from "./PersonForm";
import { PlacesView } from "./PlacesView";
import { ProfileCard, type CardAction } from "./ProfileCard";
import { RelationFinder } from "./RelationFinder";
import { SearchPalette } from "./SearchPalette";
import { HideDialog } from "./HideDialog";
import { ShareDialog } from "./ShareDialog";
import { TimelineView } from "./TimelineView";
import { useToast } from "./Toasts";
import { Toolbar, type ViewTab } from "./Toolbar";
import { useWorkspace, errorMessage, type WorkspaceApi } from "./useWorkspace";
import { ClaimMe } from "./ClaimMe";
import { ViewControls, type AccountOption } from "./ViewControls";
import styles from "./Workspace.module.css";

interface Props {
  repo: Repository;
  accounts?: AccountOption[];
  onAccount?(id: string): void;
  accountSlot?: React.ReactNode;
  empty?(reload: () => Promise<void>): React.ReactNode;
}

function usePreference<T extends string>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      return (localStorage.getItem(key) as T | null) ?? fallback;
    } catch {
      return fallback;
    }
  });
  const update = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, next);
      } catch {}
    },
    [key],
  );
  return [value, update] as const;
}

export function Workspace(props: Props) {
  const api = useWorkspace(props.repo);

  if (api.error && !api.data) {
    return (
      <div className={styles.state}>
        <p>{api.error}</p>
        <button className="btn" onClick={api.reload}>
          Try again
        </button>
      </div>
    );
  }
  if (!api.data || !api.view) {
    return (
      <div className={styles.state} aria-busy="true">
        <TreeLoader />
        <p>Loading your family…</p>
      </div>
    );
  }
  if (!api.data.branches.length && props.empty) return <>{props.empty(api.reload)}</>;
  return <Loaded {...props} api={api} view={api.view} />;
}

function TreeLoader() {
  const nodes = [
    [70, 24, "core", 0],
    [130, 24, "mat", 0],
    [100, 84, "pat", 1],
    [40, 84, "inl", 1],
    [70, 144, "core", 2],
    [130, 144, "mat", 2],
  ] as const;
  const links = ["M100 24 L100 84", "M100 84 L40 84", "M70 84 C70 110 70 120 70 144", "M70 84 C100 110 130 120 130 144"];
  return (
    <svg className={styles.loader} viewBox="0 0 170 170" width="150" height="150" aria-hidden="true">
      {links.map((d, i) => (
        <path key={d} d={d} className={styles.loaderLink} style={{ animationDelay: `${i * 0.25 + 0.3}s` }} />
      ))}
      {nodes.map(([x, y, side, gen], i) => (
        <circle key={i} cx={x} cy={y} r={15} className={`${styles.loaderNode} s-${side}`} style={{ animationDelay: `${gen * 0.45 + (i % 2) * 0.12}s` }} />
      ))}
    </svg>
  );
}

const narrow = () => window.innerWidth <= 860;

function Loaded({ repo, accounts, onAccount, accountSlot, api, view }: Props & { api: WorkspaceApi; view: TreeView }) {
  const data = api.data!;
  const notify = useToast();
  const canvas = useRef<CanvasHandle>(null);
  const [tab, setTab] = useState<ViewTab>("tree");
  const [selected, setSelected] = useState<string | null>(null);
  const [persp, setPersp] = useState<string | null>(data.me);
  const [terms, setTerms] = usePreference<Terms>("kutumb:terms", "en");
  const [colorBy, setColorBy] = usePreference<ColorBy>("kutumb:color", "side");
  const [panel, setPanel] = useState<"finder" | "activity" | null>(null);
  const [finder, setFinder] = useState({ from: data.me ?? "", to: "" });
  const [activityTab, setActivityTab] = useState<ActivityTab>("changes");
  const [form, setForm] = useState<FormMode | null>(null);
  const [share, setShare] = useState<string | null>(null);
  const [hiding, setHiding] = useState<ViewPerson | null>(null);
  const [audience, setAudience] = useState<number | null>(null);
  const [search, setSearch] = useState(false);
  const [legendHighlight, setLegendHighlight] = useState<Highlight | null>(null);
  const [keyOpen, setKeyOpen] = useState(false);
  const [scope, setScope] = usePreference<Scope>("kutumb:scope", narrow() ? "close" : "all");
  const [intro, setIntro] = useState(true);
  const [hint, setHint] = useState(true);
  const [today] = useState(() => new Date());
  const [claimDismissed, setClaimDismissed] = useState(false);

  const activePersp = persp && view.people.has(persp) ? persp : data.me && view.people.has(data.me) ? data.me : null;
  const relations = useMemo(() => (activePersp ? relationsFrom(view, activePersp) : new Map()), [view, activePersp]);

  const ctx = useMemo<TreeContextValue>(() => {
    const colorOf = (id: string) => {
      if (colorBy === "branch") {
        const branch = view.branches.get(view.people.get(id)?.branchId ?? "");
        return branch ? `c-${view.colors.get(branch.doc.id)}` : "s-none";
      }
      return `s-${sideOf(relations.get(id)?.codes)}`;
    };
    return {
      view,
      relations,
      account: data.account,
      me: data.me,
      persp: activePersp,
      terms,
      colorBy,
      colorOf,
      sideOf: (id) => sideOf(relations.get(id)?.codes),
      describeId: (id) => describe(relations.get(id)?.codes, terms),
      firstName: (id) => firstNameOf(view.people.get(id)?.name ?? ""),
    };
  }, [view, relations, data.account, data.me, activePersp, terms, colorBy]);

  const shown = useMemo(
    () => (scope === "close" && activePersp ? nearView(view, new Set([...relations].filter(([, r]) => isNear(r.codes)).map(([id]) => id))) : view),
    [scope, activePersp, view, relations],
  );
  const canvasCtx = useMemo(() => (shown === view ? ctx : { ...ctx, view: shown }), [ctx, shown, view]);

  const { positions, drag, drop, arrange, arranged } = usePositions(shown, `kutumb:positions:${repo.mode}:${data.account.id}`);

  const cardOpen = !!selected && view.people.has(selected);
  const insets = useCallback(
    (card = cardOpen): Insets => {
      if (narrow()) return { top: panel ? window.innerHeight * 0.4 : 90, bottom: card ? window.innerHeight * 0.5 : 70 };
      return { left: panel ? 380 : 290, right: card ? 410 : 70, top: 90, bottom: 40 };
    },
    [cardOpen, panel],
  );

  const ready = positions.size > 0;
  const startId = data.me && view.people.has(data.me) ? data.me : null;
  useEffect(() => {
    if (!ready) return;
    if (narrow() && startId) canvas.current?.focus(startId, { top: 130, bottom: 40 }, 0.72);
    else canvas.current?.fit(narrow() ? { top: 110, bottom: 70 } : { left: 260, top: 80, bottom: 30 }, true);
  }, [ready, startId]);

  const duplicateCount = view.duplicates.size;
  useEffect(() => {
    if (duplicateCount)
      notify(`${duplicateCount} ${duplicateCount === 1 ? "person is" : "people are"} saved in two branches. Open their card to see which, and keep one copy.`);
  }, [duplicateCount, notify]);

  useEffect(() => {
    const intro = setTimeout(() => setIntro(false), 2200);
    const tip = setTimeout(() => setHint(false), 7000);
    return () => {
      clearTimeout(intro);
      clearTimeout(tip);
    };
  }, []);

  const path = useMemo(() => {
    if (panel !== "finder" || !finder.from || !finder.to || finder.from === finder.to) return null;
    return view.people.has(finder.from) && view.people.has(finder.to) ? findPath(view, finder.from, finder.to) : null;
  }, [panel, finder, view]);
  const pathHighlight = useMemo<Highlight | null>(() => (path ? { nodes: new Set(path.path), links: pathLinks(view, path) } : null), [path, view]);

  useEffect(() => {
    if (path) canvas.current?.fitIds(path.path, insets(false));
  }, [path, insets]);

  const focusOn = useCallback(
    (id: string) => {
      if (!shown.people.has(id)) setScope("all");
      setTab("tree");
      setSelected(id);
      if (narrow()) setPanel(null);
      requestAnimationFrame(() => canvas.current?.focus(id, insets(true)));
    },
    [insets, shown, setScope],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as Element).closest?.("input, textarea, select");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        setSearch(true);
      } else if (e.key === "Escape" && !form && !share && !search) {
        if (panel) setPanel(null);
        else setSelected(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [form, share, search, panel]);

  const owned = [...view.branches.values()].filter((b) => b.role === "owner");
  const ownedKey = owned.map((b) => b.doc.id).join(",");
  useEffect(() => {
    let active = true;
    const ids = ownedKey ? ownedKey.split(",") : [];
    Promise.all(ids.map((id) => repo.members(id)))
      .then((lists) => {
        const emails = new Set(lists.flat().map((m) => m.email.toLowerCase()));
        emails.delete(data.account.email.toLowerCase());
        if (active) setAudience(emails.size);
      })
      .catch(() => active && setAudience(null));
    return () => {
      active = false;
    };
  }, [repo, ownedKey, data.account.email, share]);
  const approvals = pendingForOwner(api.suggestions, new Set(owned.map((b) => b.doc.id))).length;

  const run = async (work: () => Promise<unknown>, done?: string) => {
    try {
      await work();
      if (done) notify(done);
      return true;
    } catch (e) {
      notify(errorMessage(e));
      return false;
    }
  };

  const openAdd = (anchor: ViewPerson, relation: Relation) => {
    const parents = view.unions.find((u) => u.children.includes(anchor.id));
    if (relation === "sibling" && parents) {
      const branch = view.branches.get(parents.branchId);
      if (!branch || branch.role === "viewer") {
        return notify(
          `${firstNameOf(anchor.name)}’s family is in the ${branch?.doc.name ?? "other"} branch. Ask ${firstNameOf(branch?.ownerName ?? "its owner")} to add siblings.`,
        );
      }
    }
    if (relation !== "parent") {
      setForm({ mode: "add", anchor, relation, branchChoice: "none", suggestBranch: false });
      return;
    }
    if (parents) {
      if (parents.partners.length >= 2) return notify(`${firstNameOf(anchor.name)} already has two parents in the tree.`);
      const branch = view.branches.get(parents.branchId);
      if (!branch || branch.role === "viewer") {
        return notify(
          `${firstNameOf(anchor.name)}’s parents are in the ${branch?.doc.name ?? "other"} branch. Ask ${firstNameOf(branch?.ownerName ?? "its owner")} to add them.`,
        );
      }
      setForm({ mode: "add", anchor, relation, branchChoice: "none", suggestBranch: false });
      return;
    }
    const marriedIn = view.unions.some(
      (u) => u.partners.includes(anchor.id) && u.partners.some((p) => p !== anchor.id && view.unions.some((x) => x.children.includes(p))),
    );
    const canEditHome = anchor.role === "owner" || anchor.role === "editor";
    setForm({ mode: "add", anchor, relation, branchChoice: canEditHome ? "optional" : "required", suggestBranch: marriedIn });
  };

  const onCard = async (action: CardAction) => {
    const person = selected ? view.people.get(selected) : undefined;
    if (!person) return;
    switch (action.type) {
      case "close":
        setSelected(null);
        break;
      case "go":
        focusOn(action.id);
        break;
      case "persp":
        setPersp(person.id);
        notify(`Labels now read from ${firstNameOf(person.name)}’s side. Your access doesn’t change.`);
        break;
      case "relate":
        setFinder({ from: activePersp ?? person.id, to: person.id });
        setPanel("finder");
        if (narrow()) setSelected(null);
        break;
      case "edit":
        setForm({ mode: "edit", person });
        break;
      case "suggest":
        setForm({ mode: "suggest", person, ownerName: view.branches.get(person.branchId)?.ownerName ?? "the owner" });
        break;
      case "add":
        openAdd(person, action.relation);
        break;
      case "trash":
        if (await run(() => api.trash(person), `${firstNameOf(person.name)} moved to trash. Restore from Activity → Trash.`)) setSelected(null);
        break;
      case "photo":
        await run(async () => api.edit(person, { photo: await shrinkImage(action.file) }), "Photo saved");
        break;
      case "share":
        setShare(person.branchId);
        break;
      case "split":
        await run(async () => setShare(await api.split(person)), `${firstNameOf(person.name)}’s family is now its own branch`);
        break;
      case "hide":
        setHiding(person);
        break;
      case "order": {
        const union = view.unions.find((u) => u.children.includes(person.id));
        if (!union) break;
        const order = childOrder(view, union).filter((id) => view.people.get(id)?.kind === "human");
        const at = order.indexOf(person.id);
        const to = at + action.step;
        if (at < 0 || to < 0 || to >= order.length) break;
        [order[at], order[to]] = [order[to], order[at]];
        const label = to === 0 ? "eldest" : to === order.length - 1 ? "youngest" : `number ${to + 1} of ${order.length}`;
        await run(
          () => api.reorderChildren(union, order, `set ${person.name} as ${label} in birth order`),
          `${firstNameOf(person.name)} is now ${to === 0 ? "the eldest" : to === order.length - 1 ? "the youngest" : `number ${to + 1} of ${order.length}`}`,
        );
        break;
      }
      case "request":
        await run(async () => {
          const url = await repo.requestAccess(person.branchId);
          if (url) window.open(url, "_blank", "noopener");
          else {
            await api.refreshSuggestions();
            notify(`Asked the owner of ${person.branchName} for access`);
          }
        });
        break;
    }
  };

  const onStub = async (link: { branchId: string; branchName: string }) => {
    await run(async () => {
      const url = await repo.requestAccess(link.branchId);
      if (url) window.open(url, "_blank", "noopener");
      else {
        await api.refreshSuggestions();
        notify(`Asked for access to the ${link.branchName} branch`);
      }
    });
  };

  const submitForm = async (fields: PersonFields, newBranch: boolean) => {
    if (!form) return;
    if (form.mode === "add") {
      const parents = form.relation === "parent" || form.relation === "sibling" ? view.unions.find((u) => u.children.includes(form.anchor.id)) : undefined;
      let created: { id: string; branchName: string } | null = null;
      const ok = await run(async () => {
        created = await api.add(form.anchor, form.relation, fields, newBranch, parents?.branchId);
      });
      if (ok && created) {
        const { id, branchName } = created;
        setForm(null);
        notify(`${firstNameOf(fields.name)} added to the ${branchName} branch`);
        setTimeout(() => focusOn(id), 80);
      }
      return;
    }
    const person = form.person;
    const changes = Object.fromEntries(
      (Object.keys(fields) as (keyof PersonFields)[]).filter((k) => (person[k] ?? BLANK_FIELDS[k]) !== fields[k]).map((k) => [k, fields[k]]),
    ) as Partial<PersonFields>;
    if (!Object.keys(changes).length) {
      setForm(null);
      notify("Nothing changed");
      return;
    }
    if (form.mode === "edit") {
      if (await run(() => api.edit(person, changes), "Saved")) setForm(null);
    } else if (
      await run(
        async () => {
          await repo.suggest({ branchId: person.branchId, personId: person.id, changes });
          await api.refreshSuggestions();
        },
        `Sent to ${firstNameOf(form.ownerName)} for approval`,
      )
    ) {
      setForm(null);
    }
  };

  const selectedPerson = selected ? view.people.get(selected) : undefined;
  const selectedBranch = selectedPerson ? view.branches.get(selectedPerson.branchId) : undefined;
  const isBranchTop = !!(selectedPerson && selectedBranch && rootsOf(selectedBranch.doc).includes(selectedPerson.id));
  const splitSize = selectedPerson && selectedBranch ? subtreeOf(selectedBranch.doc, selectedPerson.id).size : 0;
  const accessRequested =
    !!selectedPerson &&
    api.suggestions.some((s) => s.type === "access" && s.by === data.account.id && s.branchId === selectedPerson.branchId && s.status === "pending");
  const cardBlockers = selectedPerson && selectedBranch ? trashBlockers(selectedBranch.doc, selectedPerson.id) : [];
  const [lastSelected, setLastSelected] = useState<ViewPerson | undefined>(undefined);
  if (selectedPerson && selectedPerson !== lastSelected) setLastSelected(selectedPerson);
  const cardPerson = selectedPerson ?? lastSelected;

  return (
    <TreeContext.Provider value={ctx}>
      <div className={styles.app}>
        <Toolbar
          tab={tab}
          demo={repo.mode === "demo"}
          saving={api.saving}
          approvals={approvals}
          canShare={owned.length > 0}
          audience={audience}
          onTab={setTab}
          onSearch={() => setSearch(true)}
          onActivity={() => {
            setTab("tree");
            setActivityTab(approvals ? "approvals" : "changes");
            setPanel(panel === "activity" ? null : "activity");
          }}
          onFinder={() => {
            setTab("tree");
            if (panel === "finder") setPanel(null);
            else {
              const from = activePersp ?? [...view.people.keys()][0];
              const to =
                finder.to && finder.to !== from && view.people.has(finder.to) ? finder.to : ([...view.people.keys()].find((id) => id !== from) ?? from);
              setFinder({ from, to });
              setPanel("finder");
            }
          }}
          onShare={() => owned[0] && setShare(owned[0].doc.id)}
          account={accountSlot}
        />
        <main className={styles.main}>
          <section className={`${styles.view} ${tab === "tree" ? styles.active : ""}`} aria-label="Tree view" aria-hidden={tab !== "tree"}>
            <TreeContext.Provider value={canvasCtx}>
              <Canvas
                ref={canvas}
                positions={positions}
                selectedId={selected}
                highlight={pathHighlight ?? legendHighlight}
                pathing={!!pathHighlight}
                intro={intro}
                onSelect={(id) => {
                  if (id) focusOn(id);
                  else {
                    setSelected(null);
                    setPanel(null);
                  }
                }}
                onStub={(stub) => onStub(stub.link)}
                onDrag={drag}
                onDrop={drop}
                onInteract={() => setHint(false)}
              />
            </TreeContext.Provider>
            <ViewControls
              compact={cardOpen || !!panel}
              accounts={accounts}
              accountId={data.account.id}
              onAccount={onAccount}
              onTerms={setTerms}
              scope={scope}
              onScope={setScope}
              onColorBy={setColorBy}
              onBackToMe={() => setPersp(data.me)}
              keyOpen={keyOpen}
              onKey={() => setKeyOpen((o) => !o)}
            />
            <Dock today={today} open={keyOpen} onGo={focusOn} onHighlight={setLegendHighlight} />
            <div className={`${floating.zoom} comic`}>
              <button onClick={() => canvas.current?.zoomBy(1.3)} aria-label="Zoom in">
                +
              </button>
              <button onClick={() => canvas.current?.zoomBy(1 / 1.3)} aria-label="Zoom out">
                −
              </button>
              <button className={floating.small} onClick={() => canvas.current?.fit(insets())} aria-label="Fit the whole tree">
                Fit
              </button>
              <button
                className={floating.small}
                onClick={() => {
                  arrange();
                  notify(arranged ? "Everyone is already neatly arranged" : "Tree arranged");
                  setTimeout(() => canvas.current?.fit(insets()), 700);
                }}
                aria-label="Auto-arrange the tree"
                title="Auto-arrange"
              >
                Tidy
              </button>
            </div>
            <div className={`${floating.hint} ${hint ? "" : floating.hintGone}`}>
              {repo.mode === "demo"
                ? "Drag to move · pinch or scroll to zoom · tap anyone · switch “Signed in as” to see what each relative sees"
                : "Drag to move · pinch or scroll to zoom · tap anyone to open their card"}
            </div>
            {cardPerson && (
              <ProfileCard
                person={cardPerson}
                open={cardOpen}
                isBranchTop={isBranchTop}
                splitSize={splitSize}
                accessRequested={accessRequested}
                trashBlockers={cardBlockers}
                onAction={onCard}
              />
            )}
            {panel === "finder" && (
              <RelationFinder
                from={finder.from}
                to={finder.to}
                result={path}
                onChange={(from, to) => setFinder({ from, to })}
                onGo={focusOn}
                onClose={() => setPanel(null)}
              />
            )}
            {panel === "activity" && (
              <ActivityPanel
                tab={activityTab}
                suggestions={api.suggestions}
                busy={api.saving}
                onTab={setActivityTab}
                onUndo={(branchId, entryId) => run(() => api.undoEntry(branchId, entryId), "Change undone")}
                onRestore={(branchId, personId, name) => run(() => api.restore(branchId, personId, name), `${firstNameOf(name)} is back in the tree`)}
                onResolve={(s, accept) => run(() => api.approve(s, accept), accept ? "Approved" : "Declined")}
                onClose={() => setPanel(null)}
              />
            )}
          </section>
          {tab === "places" && (
            <section className={`${styles.view} ${styles.scroll} ${styles.active}`} aria-label="Places view">
              <PlacesView onGo={focusOn} />
            </section>
          )}
          {tab === "timeline" && (
            <section className={`${styles.view} ${styles.scroll} ${styles.active}`} aria-label="Timeline view">
              <TimelineView onGo={focusOn} />
            </section>
          )}
        </main>
        {form && <PersonForm form={form} busy={api.saving} onSubmit={submitForm} onClose={() => setForm(null)} />}
        {share && view.branches.has(share) && (
          <ShareDialog key={share} repo={repo} api={api} branchId={share} onBranch={setShare} onClose={() => setShare(null)} />
        )}
        {hiding && view.people.has(hiding.id) && (
          <HideDialog
            person={hiding}
            busy={api.saving}
            onHide={async (ids) => {
              const ok = await run(
                () => api.makePrivate(hiding, ids),
                `${ids.size === 1 ? firstNameOf(hiding.name) + " is" : `${ids.size} people are`} now hidden from others. Only you can see them.`,
              );
              if (ok) setHiding(null);
            }}
            onClose={() => setHiding(null)}
          />
        )}
        {!data.me && !claimDismissed && repo.mode === "drive" && (
          <ClaimMe
            people={[...view.people.values()].filter((p) => p.access === "full" && p.kind === "human")}
            onPick={(id) =>
              run(async () => {
                await repo.setMe(id);
                setPersp(id);
                await api.reload();
              }, "Relations now read from your side")
            }
            onSkip={() => setClaimDismissed(true)}
          />
        )}
        {search && (
          <SearchPalette
            onPick={(id) => {
              setSearch(false);
              focusOn(id);
            }}
            onClose={() => setSearch(false)}
          />
        )}
      </div>
    </TreeContext.Provider>
  );
}
