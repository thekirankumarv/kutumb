"use client";

import { isDeceased } from "@/lib/model/dates";
import type { ViewPerson } from "@/lib/model/view";
import styles from "./Avatar.module.css";
import { isUnknown, useTree } from "./context";

type Size = "sm" | "md" | "lg" | "xl";

export function Avatar({ person, size = "lg" }: { person: ViewPerson; size?: Size }) {
  const { colorOf } = useTree();
  const limited = person.access === "limited";
  const initials =
    person.kind === "pet"
      ? "🐾"
      : isUnknown(person.name)
        ? "?"
        : person.name
            .split(/\s+/)
            .map((w) => w[0])
            .slice(0, 2)
            .join("")
            .toUpperCase();
  const className = [styles.avatar, styles[size], colorOf(person.id), isDeceased(person) ? styles.gone : "", limited ? styles.limited : ""].join(" ");
  return (
    <span className={className} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {person.photo && !limited ? <img src={person.photo} alt="" /> : initials}
    </span>
  );
}
