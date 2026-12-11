const parse = (iso: string) => new Date(`${iso}T00:00:00`);

export function ageOn(dob: string, on: Date | string): number | null {
  if (!dob) return null;
  const birth = parse(dob);
  const end = typeof on === "string" ? parse(on) : on;
  let age = end.getFullYear() - birth.getFullYear();
  const beforeBirthday = end.getMonth() < birth.getMonth() || (end.getMonth() === birth.getMonth() && end.getDate() < birth.getDate());
  if (beforeBirthday) age--;
  return age;
}

export function nextBirthday(dob: string, today: Date) {
  const birth = parse(dob);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const next = new Date(start.getFullYear(), birth.getMonth(), birth.getDate());
  if (next < start) next.setFullYear(next.getFullYear() + 1);
  return { days: Math.round((next.getTime() - start.getTime()) / 86_400_000), turns: next.getFullYear() - birth.getFullYear() };
}

export const formatDate = (iso: string, style: "long" | "month" = "long") =>
  iso
    ? parse(iso).toLocaleDateString("en-IN", style === "long" ? { day: "numeric", month: "short", year: "numeric" } : { month: "short", year: "numeric" })
    : "";

export const year = (iso: string) => iso.slice(0, 4);

export const isDeceased = (p: { deceased?: boolean; dod: string }) => Boolean(p.deceased || p.dod);
