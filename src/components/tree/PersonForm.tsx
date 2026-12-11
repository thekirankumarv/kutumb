"use client";

import { useState } from "react";
import { shrinkImage } from "@/lib/image";
import { BLANK_FIELDS, familyName } from "@/lib/model/mutations";
import type { Gender, PersonFields, Relation } from "@/lib/model/types";
import type { ViewPerson } from "@/lib/model/view";
import { firstNameOf } from "./context";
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

const RELATION_WORD: Record<Relation, string> = { parent: "parent", partner: "partner", child: "child", pet: "pet" };
const GENDERS: [Gender, string][] = [
  ["m", "Male"],
  ["f", "Female"],
  ["o", "Other"],
];

export function PersonForm({ form, busy, onSubmit, onClose }: Props) {
  const source = form.mode === "add" ? null : form.person;
  const isPet = form.mode === "add" ? form.relation === "pet" : source!.kind === "pet";
  const [fields, setFields] = useState<PersonFields>(() => {
    if (source) {
      const { name, gender, dob, dod, deceased, birthPlace, city, country, work, notes, photo } = source;
      return { name, gender, dob, dod, deceased: Boolean(deceased || dod), birthPlace, city, country, work, notes, photo };
    }
    const anchor = (form as Extract<FormMode, { mode: "add" }>).anchor;
    return { ...BLANK_FIELDS, gender: isPet ? "o" : "m", city: anchor.city, country: anchor.country };
  });
  const [newBranch, setNewBranch] = useState(form.mode === "add" && (form.branchChoice === "required" || form.suggestBranch));
  const [error, setError] = useState("");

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
    if (!fields.name.trim()) {
      setError("Enter a name first.");
      return;
    }
    if (fields.dob && fields.dod && fields.dod < fields.dob) {
      setError("The date of passing can’t be before the date of birth.");
      return;
    }
    onSubmit({ ...fields, name: fields.name.trim() }, newBranch);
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
          <label className="field">
            Date of birth
            <input type="date" value={fields.dob} onChange={(e) => set("dob", e.target.value)} />
          </label>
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
