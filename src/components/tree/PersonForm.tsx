"use client";

import { useState } from "react";
import { shrinkImage } from "@/lib/image";
import { precisionOf, type DobPrecision } from "@/lib/model/dates";
import { BLANK_FIELDS, familyName } from "@/lib/model/mutations";
import type { Gender, PersonFields, Relation } from "@/lib/model/types";
import type { ViewPerson } from "@/lib/model/view";
import { firstNameOf, UNKNOWN } from "./context";
import { Dialog } from "./Dialog";
import styles from "./PersonForm.module.css";

export type FormMode =
  | { mode: "add"; anchor: ViewPerson; relation: Relation; branchChoice: "optional" | "required" | "none"; suggestBranch: boolean }
  | { mode: "edit"; person: ViewPerson }
  | { mode: "suggest"; person: ViewPerson; ownerName: string };

interface Props {
  form: FormMode;
  busy: boolean;
  onSubmit(fields: PersonFields, newBranch: boolean): void;
  onClose(): void;
}

const RELATION_WORD: Record<Relation, string> = { parent: "parent", partner: "partner", child: "child", sibling: "sibling", pet: "pet" };
const GENDERS: [Gender, string][] = [
  ["m", "Male"],
  ["f", "Female"],
  ["o", "Other"],
];
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString("en-IN", { month: "long" }));
const pad = (n: number | string) => String(n).padStart(2, "0");

export function PersonForm({ form, busy, onSubmit, onClose }: Props) {
  const source = form.mode === "add" ? null : form.person;
  const isPet = form.mode === "add" ? form.relation === "pet" : source!.kind === "pet";
  const [fields, setFields] = useState<PersonFields>(() => {
    if (source) {
      const { name, shortName = "", gender, dob, dod, deceased, birthPlace, city, state = "", country, work, notes, photo } = source;
      return { name, shortName, gender, dob, dod, deceased: Boolean(deceased || dod), birthPlace, city, state, country, work, notes, photo };
    }
    const anchor = (form as Extract<FormMode, { mode: "add" }>).anchor;
    return { ...BLANK_FIELDS, gender: isPet ? "o" : "m", city: anchor.city, state: anchor.state ?? "", country: anchor.country };
  });
  const [newBranch, setNewBranch] = useState(form.mode === "add" && (form.branchChoice === "required" || form.suggestBranch));
  const [error, setError] = useState("");
  const [dobMode, setDobMode] = useState<DobPrecision>(() => precisionOf(fields.dob) ?? "full");
  const dobMonth = dobMode === "day" ? fields.dob.slice(2, 4) : "";
  const dobDay = dobMode === "day" ? fields.dob.slice(5, 7) : "";

  const set = <K extends keyof PersonFields>(key: K, value: PersonFields[K]) => setFields((f) => ({ ...f, [key]: value }));

  const title =
    form.mode === "add"
      ? `Add ${firstNameOf(form.anchor.name)}’s ${RELATION_WORD[form.relation]}`
      : form.mode === "edit"
        ? `Edit ${form.person.name}`
        : `Suggest an edit to ${form.person.name}`;
  const subtitle =
    form.mode === "suggest"
      ? `${firstNameOf(form.ownerName)} manages the ${form.person.branchName} branch and reviews suggestions before everyone sees them.`
      : form.mode === "add"
        ? newBranch
          ? `Saved as a new branch you own: ${familyName(fields.name || "New")}.`
          : `Saved to the ${form.anchor.branchName} branch.`
        : `Saved to the ${form.person.branchName} branch.`;
  const submitText = form.mode === "add" ? "Add to tree" : form.mode === "edit" ? "Save changes" : "Send suggestion";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fields.name.trim() && (form.mode !== "add" || isPet)) {
      setError("Enter a name first.");
      return;
    }
    if (fields.dob && !precisionOf(fields.dob)) {
      setError(dobMode === "day" ? "Pick both the month and the day of birth." : "Enter the birth year as four digits, like 1958.");
      return;
    }
    if (dobMode === "day" && +dobDay > new Date(2000, +dobMonth, 0).getDate()) {
      setError(`${MONTHS[+dobMonth - 1]} doesn’t have ${+dobDay} days.`);
      return;
    }
    if (fields.dob && fields.dod && /^\d/.test(fields.dob) && fields.dod.slice(0, fields.dob.length) < fields.dob) {
      setError("The date of passing can’t be before the date of birth.");
      return;
    }
    const trimmed = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" && k !== "photo" ? v.trim().replace(/\s+/g, " ") : v]));
    onSubmit({ ...(trimmed as PersonFields), name: (trimmed.name as string) || UNKNOWN }, newBranch);
  };

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      set("photo", await shrinkImage(file));
    } catch {
      setError("That file couldn’t be read as an image. Try a JPG or PNG.");
    }
  };

  return (
    <Dialog label={title} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <h3>{title}</h3>
        <p className={styles.subtitle}>{subtitle}</p>
        <div className={styles.grid}>
          <label className={`field ${styles.full}`}>
            Full name
            <input autoFocus value={fields.name} onChange={(e) => set("name", e.target.value)} placeholder={isPet ? "e.g. Mishti" : "e.g. Kavya Sharma"} />
            {form.mode === "add" && !isPet && (
              <small className={styles.optional}>
                Don’t know their name yet? Leave it blank. They show as “Unknown” and you can keep adding people below them.
              </small>
            )}
          </label>
          <label className={`field ${styles.full}`}>
            <span>
              Name on tree <span className={styles.optional}>(optional)</span>
            </span>
            <input
              value={fields.shortName ?? ""}
              onChange={(e) => set("shortName", e.target.value)}
              placeholder={fields.name.trim() ? firstNameOf(fields.name) : "Short name shown under the circle"}
              maxLength={24}
            />
          </label>
          {!isPet && (
            <fieldset className={`${styles.full} ${styles.radios}`}>
              <legend className="label">Gender</legend>
              {GENDERS.map(([value, text]) => (
                <label key={value}>
                  <input type="radio" name="gender" checked={fields.gender === value} onChange={() => set("gender", value)} />
                  {text}
                </label>
              ))}
            </fieldset>
          )}
          <fieldset className={`${styles.full} ${styles.dob}`}>
            <legend className="label">Date of birth</legend>
            <select
              className="input"
              aria-label="How much of the birth date to save"
              value={dobMode}
              onChange={(e) => {
                setDobMode(e.target.value as DobPrecision);
                set("dob", "");
              }}
            >
              <option value="full">Full date</option>
              <option value="day">Day and month only</option>
              <option value="year">Year only</option>
            </select>
            {dobMode === "full" && (
              <input type="date" className="input" aria-label="Date of birth" value={fields.dob} onChange={(e) => set("dob", e.target.value)} />
            )}
            {dobMode === "day" && (
              <>
                <select className="input" aria-label="Birth month" value={dobMonth} onChange={(e) => set("dob", `--${e.target.value}-${dobDay}`)}>
                  <option value="">Month</option>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={pad(i + 1)}>
                      {m}
                    </option>
                  ))}
                </select>
                <select className="input" aria-label="Birth day" value={dobDay} onChange={(e) => set("dob", `--${dobMonth}-${e.target.value}`)}>
                  <option value="">Day</option>
                  {Array.from({ length: 31 }, (_, i) => (
                    <option key={i} value={pad(i + 1)}>
                      {i + 1}
                    </option>
                  ))}
                </select>
              </>
            )}
            {dobMode === "year" && (
              <input
                className="input"
                aria-label="Birth year"
                inputMode="numeric"
                placeholder="e.g. 1958"
                maxLength={4}
                value={fields.dob}
                onChange={(e) => set("dob", e.target.value.replace(/\D/g, ""))}
              />
            )}
          </fieldset>
          <label className={`${styles.full} ${styles.passed}`}>
            <input
              type="checkbox"
              checked={fields.deceased}
              onChange={(e) => setFields((f) => ({ ...f, deceased: e.target.checked, dod: e.target.checked ? f.dod : "" }))}
            />
            {isPet ? "Passed away" : "Passed away · shown with a dotted circle and “In loving memory”"}
          </label>
          {fields.deceased && (
            <label className="field">
              Date of passing <span className={styles.optional}>(if known)</span>
              <input type="date" value={fields.dod} onChange={(e) => set("dod", e.target.value)} />
            </label>
          )}
          <label className="field">
            Born in
            <input value={fields.birthPlace} onChange={(e) => set("birthPlace", e.target.value)} placeholder="City" />
          </label>
          <label className="field">
            Lives in
            <input value={fields.city} onChange={(e) => set("city", e.target.value)} placeholder="City" />
          </label>
          <label className="field">
            State
            <input value={fields.state ?? ""} onChange={(e) => set("state", e.target.value)} placeholder="e.g. Karnataka" />
          </label>
          <label className="field">
            Country
            <input value={fields.country} onChange={(e) => set("country", e.target.value)} list="countries" placeholder="Country" />
          </label>
          <label className="field">
            {isPet ? "Animal and breed" : "Work"}
            <input value={fields.work} onChange={(e) => set("work", e.target.value)} />
          </label>
          <label className={`field ${styles.full}`}>
            Notes and stories
            <textarea rows={3} value={fields.notes} onChange={(e) => set("notes", e.target.value)} placeholder="What should the next generation know?" />
          </label>
          <label className={`field ${styles.full}`}>
            Photo
            <input type="file" accept="image/*" onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
          {form.mode === "add" && form.relation === "parent" && form.branchChoice !== "none" && (
            <label className={`${styles.full} ${styles.branch}`}>
              <input type="checkbox" checked={newBranch} disabled={form.branchChoice === "required"} onChange={(e) => setNewBranch(e.target.checked)} />
              <span>
                <b>Start a new family branch for {firstNameOf(form.anchor.name)}’s parents</b>
                {form.branchChoice === "required"
                  ? "You can only view this branch, so the parents go into a new branch you own."
                  : `${firstNameOf(form.anchor.name)} married into this family. Their parents’ side is usually its own branch, so it can be shared separately.`}
              </span>
            </label>
          )}
        </div>
        <datalist id="countries">
          {["India", "Canada", "United Kingdom", "United States", "Australia", "United Arab Emirates", "Singapore", "Germany", "New Zealand", "Nepal"].map(
            (c) => (
              <option key={c} value={c} />
            ),
          )}
        </datalist>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.footer}>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={busy}>
            {submitText}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
