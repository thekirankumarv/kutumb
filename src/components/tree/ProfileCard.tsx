"use client";

import { useState } from "react";
import { ageOn, formatDate, isDeceased, precisionOf, year } from "@/lib/model/dates";
import type { Relation } from "@/lib/model/types";
import { childOrder, familyOf, type ViewPerson } from "@/lib/model/view";
import { Avatar } from "./Avatar";
import { firstNameOf, isUnknown, useTree } from "./context";
import styles from "./ProfileCard.module.css";

export type CardAction =
  | { type: "close" }
  | { type: "go"; id: string }
  | { type: "persp" }
  | { type: "relate" }
  | { type: "edit" }
  | { type: "suggest" }
  | { type: "add"; relation: Relation }
  | { type: "trash" }
  | { type: "photo"; file: File }
  | { type: "share" }
  | { type: "split" }
  | { type: "request" }
  | { type: "order"; step: -1 | 1 }
  | { type: "hide" };

interface Props {
  person: ViewPerson;
  open: boolean;
  isBranchTop: boolean;
  splitSize: number;
  accessRequested: boolean;
  /** why this person can't go to trash yet; empty when it's safe */
  trashBlockers: string[];
  onAction(action: CardAction): void;
}

const ROLE_TEXT = { owner: "You own this branch", editor: "You can edit" } as const;

export function ProfileCard({ person, open, isBranchTop, splitSize, accessRequested, trashBlockers, onAction }: Props) {
  const tree = useTree();
  const [confirmSplit, setConfirmSplit] = useState(false);
  const [confirmTrash, setConfirmTrash] = useState(false);
  const [lastId, setLastId] = useState(person.id);
  if (lastId !== person.id) {
    setLastId(person.id);
    setConfirmSplit(false);
    setConfirmTrash(false);
  }

  const branch = tree.view.branches.get(person.branchId);
  const limited = person.access === "limited";
  const canEdit = person.role === "owner" || person.role === "editor";
  const isPet = person.kind === "pet";
  const first = firstNameOf(person.name);
  const ownerFirst = firstNameOf(branch?.ownerName ?? "the owner");
  const pillText = limited
    ? `${person.branchName} · Not shared with you`
    : person.role === "viewer"
      ? `${person.branchName} · View only · ${ownerFirst} manages it`
      : `${person.branchName} · ${ROLE_TEXT[person.role as "owner" | "editor"]}`;
  const copies = (tree.view.duplicates.get(person.id) ?? [])
    .filter((id) => id !== person.branchId)
    .map((id) => tree.view.branches.get(id)?.doc.name ?? "another");
  const pillColor = branch ? `c-${tree.view.colors.get(branch.doc.id)}` : "s-none";

  return (
    <aside className={`${styles.card} comic ${open ? styles.open : ""}`} aria-label={`${person.name} details`} aria-hidden={!open}>
      <button className={styles.close} onClick={() => onAction({ type: "close" })} aria-label="Close">
        ×
      </button>
      <div className={styles.stack} key={person.id}>
        <div className={`${styles.pill} ${pillColor}`}>
          <i className={styles.swatch} />
          {pillText}
        </div>
        <div className={styles.head}>
          <Avatar person={person} size="xl" />
          <div>
            <h2>{person.name}</h2>
            <div className={styles.meta}>{limited ? "Private branch" : lifeLine(person)}</div>
            {!limited && isDeceased(person) && <span className={styles.memory}>In loving memory</span>}
          </div>
        </div>
        <RelationBubble person={person} />
        {copies.length > 0 && (
          <p className={styles.why} role="note">
            {first} is also saved in the {copies.join(" and ")} branch. Changes here only update the {person.branchName} copy, so relatives may see different
            details. Move {first} to trash in one branch to keep a single copy.
          </p>
        )}
        {!limited && isUnknown(person.name) && (
          <p className={styles.why}>
            Name not known yet. You can keep adding people around them and fill this in when you find out.{" "}
            {canEdit && (
              <button className="btn sm primary" onClick={() => onAction({ type: "edit" })}>
                Fill in details
              </button>
            )}
          </p>
        )}
        {limited ? (
          <>
            <p className={styles.why}>
              {first} is shown because {first} is linked to a branch you can see. Photos, details and family belong to the <b>{person.branchName}</b> branch,
              and its owner decides who sees them.
            </p>
            <div className={styles.actions}>
              {accessRequested ? (
                <span className="status">Access requested</span>
              ) : (
                <button className="btn primary sm" onClick={() => onAction({ type: "request" })}>
                  Ask for access
                </button>
              )}
            </div>
          </>
        ) : (
          <FullDetails person={person} onAction={onAction} />
        )}
        {!limited && (
          <div className={styles.actions}>
            {person.id !== tree.persp && !isPet && (
              <button className="btn sm" onClick={() => onAction({ type: "persp" })}>
                See the tree from {first}’s side
              </button>
            )}
            {person.id !== tree.persp && (
              <button className="btn sm" onClick={() => onAction({ type: "relate" })}>
                How are we related?
              </button>
            )}
            {canEdit ? (
              <>
                <button className="btn sm" onClick={() => onAction({ type: "edit" })}>
                  Edit details
                </button>
                <label className="btn sm">
                  {person.photo ? "Change photo" : "Add photo"}
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) onAction({ type: "photo", file });
                    }}
                  />
                </label>
              </>
            ) : (
              <button className="btn sm" onClick={() => onAction({ type: "suggest" })}>
                Suggest an edit
              </button>
            )}
            {person.role === "owner" && !isPet && (
              <button className="btn sm" onClick={() => (isBranchTop ? onAction({ type: "share" }) : setConfirmSplit(true))}>
                Share from {first} down
              </button>
            )}
            {person.role === "owner" && person.id !== tree.me && (
              <button className="btn sm" onClick={() => onAction({ type: "hide" })}>
                Hide from others
              </button>
            )}
            {canEdit && person.id !== tree.me && (
              <button className="btn sm ghost danger" onClick={() => setConfirmTrash(true)}>
                Move to trash
              </button>
            )}
          </div>
        )}
        {confirmTrash &&
          (trashBlockers.length ? (
            <div className={styles.confirm} role="alert">
              <b>{first} can’t go to trash yet.</b>
              <ul className={styles.reasons}>
                {trashBlockers.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              Removing {first} now would leave them floating with no link to the family. Move or remove them first.
              <div className={styles.actions}>
                <button className="btn sm ghost" onClick={() => setConfirmTrash(false)}>
                  Got it
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.confirm}>
              <b>Move {first} to trash?</b> {first} disappears from the tree for everyone who can see the {person.branchName} branch. You can bring {first} back
              from Activity → Trash.
              <div className={styles.actions}>
                <button className="btn sm danger" onClick={() => onAction({ type: "trash" })}>
                  Move to trash
                </button>
                <button className="btn sm ghost" onClick={() => setConfirmTrash(false)}>
                  Cancel
                </button>
              </div>
            </div>
          ))}
        {confirmSplit && (
          <div className={styles.confirm}>
            <b>
              {first} isn’t at the top of the {person.branchName} branch.
            </b>{" "}
            To share only {first} and the {splitSize - 1} {splitSize - 1 === 1 ? "person" : "people"} below, they become their own branch. You stay the owner,
            and everyone who can see them today still can.
            <div className={styles.actions}>
              <button className="btn sm primary" onClick={() => onAction({ type: "split" })}>
                Make it a branch and share
              </button>
              <button className="btn sm ghost" onClick={() => setConfirmSplit(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {!limited && canEdit && !isPet && (
          <section>
            <h3 className={styles.sectionTitle}>Add to {first}’s family</h3>
            <div className={styles.adds}>
              {(
                [
                  ["parent", "↑", "Parent"],
                  ["partner", "♥", "Partner"],
                  ["child", "↓", "Child"],
                  ["sibling", "↔", "Sibling"],
                  ["pet", "🐾", "Pet"],
                ] as const
              ).map(([relation, icon, text]) => (
                <button key={relation} onClick={() => onAction({ type: "add", relation })}>
                  <span>{icon}</span>
                  {text}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </aside>
  );
}

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

function lifeLine(p: ViewPerson) {
  if (!p.dob) return isDeceased(p) ? "In loving memory" : "Birth date unknown";
  const unit = p.kind === "pet" ? "years old" : "yrs";
  const about = precisionOf(p.dob) === "year" ? "about " : "";
  if (!year(p.dob)) return `Birthday ${formatDate(p.dob)}${isDeceased(p) ? " · in loving memory" : ""}`;
  if (p.dod) return `${year(p.dob)} – ${year(p.dod)} · ${about}${ageOn(p.dob, p.dod)} ${unit}`;
  if (isDeceased(p)) return `b. ${formatDate(p.dob)} · in loving memory`;
  return `b. ${formatDate(p.dob)} · ${about}${ageOn(p.dob, new Date())} ${unit}`;
}

function RelationBubble({ person }: { person: ViewPerson }) {
  const { view, persp, me, terms, describeId, firstName, sideOf, colorBy, colorOf, relations } = useTree();
  const self = persp === me;
  const who = persp ? firstName(persp) : "";
  const d = describeId(person.id);
  let headline: string;
  let sub: string;
  if (person.id === persp) {
    headline = self ? "This is you" : `This is ${who}`;
    sub = self ? "Everyone’s relation is shown from your side of the family." : `You’re seeing relations from ${who}’s side.`;
  } else if (!persp) {
    headline = d.term;
    sub = "Pick which person is you, and every card will show how you’re related.";
  } else if (!relations.has(person.id)) {
    const fam = familyOf(view, person.id);
    const first = firstNameOf(person.name);
    const connected = fam.parents.length + fam.partners.length + fam.children.length + fam.siblings.length + fam.owner.length > 0;
    headline = `Not linked to ${who || "you"} yet`;
    sub = connected
      ? `${first}’s family group isn’t joined to ${self ? "yours" : `${who}’s`}. Add the relative who connects the two, such as a shared parent or a marriage, and the relation will show here.`
      : `${first} isn’t connected to anyone yet. Use “Add to ${first}’s family” below to add a parent, partner or child, or add ${first} from a relative’s card instead.`;
  } else {
    headline = terms !== "en" && d.desi ? d.desi : d.term;
    const other = d.desi ? ` · ${terms !== "en" ? d.term : d.desi}` : "";
    sub = `${self ? "Your" : `${who}’s`} ${d.chain}${other}`;
  }
  const color = colorBy === "branch" ? colorOf(person.id) : `s-${sideOf(person.id)}`;
  return (
    <div className={`bubble ${color}`} data-testid="relation">
      <strong>{headline}</strong>
      <span>{sub}</span>
    </div>
  );
}

function FullDetails({ person, onAction }: { person: ViewPerson; onAction(a: CardAction): void }) {
  const tree = useTree();
  const family = familyOf(tree.view, person.id);
  const rows = (
    [
      ["Parents", family.parents],
      ["Partner", family.partners],
      ["Children", family.children],
      ["Siblings", family.siblings],
      ["Pets", family.pets],
      ["Owner", family.owner],
    ] as const
  ).filter(([, ids]) => ids.length);
  const isPet = person.kind === "pet";
  const place = [person.city, person.state, person.country].filter(Boolean).join(", ");
  const parentsUnion = tree.view.unions.find((u) => u.children.includes(person.id));
  const birthOrder = parentsUnion ? childOrder(tree.view, parentsUnion).filter((id) => tree.view.people.get(id)?.kind === "human") : [];
  const position = birthOrder.indexOf(person.id);
  const orderRole = parentsUnion ? tree.view.branches.get(parentsUnion.branchId)?.role : undefined;
  const canOrder = orderRole === "owner" || orderRole === "editor";

  return (
    <>
      <dl className={styles.facts}>
        {isDeceased(person) && (
          <>
            <dt>Passed away</dt>
            <dd>
              {person.dod ? formatDate(person.dod) : "Date not known"}
              {person.dod && year(person.dob) ? ` · aged ${ageOn(person.dob, person.dod)}` : ""}
            </dd>
          </>
        )}
        {!isPet && birthOrder.length > 1 && position >= 0 && (
          <>
            <dt>Birth order</dt>
            <dd className={styles.order}>
              <span>
                {position === 0 ? "Eldest" : position === birthOrder.length - 1 ? "Youngest" : ordinal(position + 1)} of {birthOrder.length}
              </span>
              {canOrder && (
                <span className={styles.orderButtons}>
                  <button className="btn sm" disabled={position === 0} onClick={() => onAction({ type: "order", step: -1 })} aria-label="Make older">
                    ↑ Older
                  </button>
                  <button
                    className="btn sm"
                    disabled={position === birthOrder.length - 1}
                    onClick={() => onAction({ type: "order", step: 1 })}
                    aria-label="Make younger"
                  >
                    ↓ Younger
                  </button>
                </span>
              )}
            </dd>
          </>
        )}
        {person.birthPlace && (
          <>
            <dt>Born in</dt>
            <dd>{person.birthPlace}</dd>
          </>
        )}
        {place && (
          <>
            <dt>{isDeceased(person) ? "Lived in" : "Lives in"}</dt>
            <dd>{place}</dd>
          </>
        )}
        {person.work && (
          <>
            <dt>{isPet ? "Breed" : "Work"}</dt>
            <dd>{person.work}</dd>
          </>
        )}
      </dl>
      {person.notes && (
        <section>
          <h3 className={styles.sectionTitle}>Notes and stories</h3>
          <p className={styles.note}>{person.notes}</p>
        </section>
      )}
      {rows.length > 0 && (
        <section>
          <h3 className={styles.sectionTitle}>Family</h3>
          <div className={styles.family}>
            {rows.map(([label, ids]) => (
              <div key={label} className={styles.familyRow}>
                <span>{label}</span>
                <div className="chips">
                  {ids.map((id) => {
                    const p = tree.view.people.get(id)!;
                    return (
                      <button key={id} className={`chip ${tree.colorOf(id)}`} onClick={() => onAction({ type: "go", id })}>
                        <Avatar person={p} size="sm" />
                        {firstNameOf(p.name)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
