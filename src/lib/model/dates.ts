const parse = (iso: string) => new Date(`${iso}T00:00:00`);

export type DobPrecision = "full" | "day" | "year";

export const DOB_PATTERN = /^(\d{4}-\d{2}-\d{2}|--\d{2}-\d{2}|\d{4})$/;

export function precisionOf(dob: string): DobPrecision | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dob)) return "full";
  if (/^--\d{2}-\d{2}$/.test(dob)) return "day";
  if (/^\d{4}$/.test(dob)) return "year";
  return null;
}

const monthDay = (dob: string) => {
  const p = precisionOf(dob);
  if (p === "full") return { month: +dob.slice(5, 7) - 1, day: +dob.slice(8, 10) };
  if (p === "day") return { month: +dob.slice(2, 4) - 1, day: +dob.slice(5, 7) };
  return null;
};

export const hasBirthday = (dob: string) => monthDay(dob) !== null;

export function ageOn(dob: string, on: Date | string): number | null {
  const y = year(dob);
  if (!y) return null;
  const end = typeof on === "string" ? parse(on) : on;
  let age = end.getFullYear() - +y;
  const md = monthDay(dob);
  if (md && (end.getMonth() < md.month || (end.getMonth() === md.month && end.getDate() < md.day))) age--;
  return age;
}

export function nextBirthday(dob: string, today: Date) {
  const md = monthDay(dob)!;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const next = new Date(start.getFullYear(), md.month, md.day);
  if (next < start) next.setFullYear(next.getFullYear() + 1);
  const y = year(dob);
  return { days: Math.round((next.getTime() - start.getTime()) / 86_400_000), turns: y ? next.getFullYear() - +y : null };
}

export function formatDate(iso: string, style: "long" | "month" = "long") {
  const p = precisionOf(iso);
  if (p === "year") return iso;
  if (p === "day") return new Date(2000, +iso.slice(2, 4) - 1, +iso.slice(5, 7)).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return iso
    ? parse(iso).toLocaleDateString("en-IN", style === "long" ? { day: "numeric", month: "short", year: "numeric" } : { month: "short", year: "numeric" })
    : "";
}

export const year = (iso: string) => (/^\d{4}/.test(iso) ? iso.slice(0, 4) : "");

export const isDeceased = (p: { deceased?: boolean; dod: string }) => Boolean(p.deceased || p.dod);
