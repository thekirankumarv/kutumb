"use client";

import { memo } from "react";
import { isDeceased, year } from "@/lib/model/dates";
import type { ViewPerson } from "@/lib/model/view";
import { firstNameOf, isUnknown, nameWords } from "../context";
import styles from "./Canvas.module.css";

interface Props {
  person: ViewPerson;
  x: number;
  y: number;
  label: string;
  ariaLabel: string;
  color: string;
  isMe: boolean;
  selected: boolean;
  lit: boolean;
  delay: number;
}

const initials = (p: ViewPerson) =>
  p.kind === "pet"
    ? "🐾"
    : isUnknown(p.name)
      ? "?"
      : (p.shortName || nameWords(p.name).join(" "))
          .split(/\s+/)
          .map((w) => w[0])
          .slice(0, 2)
          .join("")
          .toUpperCase();

const MAX = 19;

export function wrap(label: string): string[] {
  const lines: string[] = [];
  for (const word of label.split(" ")) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= MAX) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length > 2) lines.splice(1, lines.length, `${lines[1]}…`);
  return lines.filter(Boolean).map((l) => (l.length > MAX ? `${l.slice(0, MAX - 1)}…` : l));
}

function PersonNodeBase({ person, x, y, label, ariaLabel, color, isMe, selected, lit, delay }: Props) {
  const limited = person.access === "limited";
  const photo = person.photo && !limited ? person.photo : "";
  const classes = [
    styles.node,
    color,
    isDeceased(person) ? styles.gone : "",
    person.kind === "pet" ? styles.pet : "",
    limited ? styles.limited : "",
    isUnknown(person.name) ? styles.unknown : "",
    isMe ? styles.me : "",
    selected ? styles.selected : "",
    lit ? styles.lit : "",
  ].join(" ");
  const clip = `clip-${person.id}`;
  const lines = wrap(label);

  return (
    <g className={classes} transform={`translate(${x},${y})`} data-id={person.id} tabIndex={0} role="button" aria-label={ariaLabel}>
      <g className={styles.pop} style={delay ? { animationDelay: `${delay}ms` } : undefined}>
        <circle className={styles.halo} r={40} />
        <circle className={styles.ring} r={38} />
        <clipPath id={clip}>
          <circle r={33} />
        </clipPath>
        <circle className={styles.face} r={33} />
        <circle className={styles.shade} r={33} />
        {photo ? (
          <image href={photo} x={-33} y={-33} width={66} height={66} clipPath={`url(#${clip})`} preserveAspectRatio="xMidYMid slice" />
        ) : (
          <text className={styles.initials} textAnchor="middle" dy=".36em">
            {initials(person)}
          </text>
        )}
        {isMe && (
          <g className={styles.youBadge}>
            <rect x={-19} y={-56} width={38} height={15} rx={7.5} />
            <text textAnchor="middle" y={-45.5}>
              YOU
            </text>
          </g>
        )}
        <text className={styles.name} textAnchor="middle" y={60}>
          {person.shortName || firstNameOf(person.name)}
        </text>
        {lines.length > 0 && (
          <text className={styles.relation} textAnchor="middle" y={76}>
            {lines.map((line, i) => (
              <tspan key={i} x={0} dy={i ? 12 : 0}>
                {line}
              </tspan>
            ))}
          </text>
        )}
        {isDeceased(person) && !limited && (
          <text className={styles.years} textAnchor="middle" y={91 + Math.max(0, lines.length - 1) * 12}>
            {year(person.dob) && person.dod ? `${year(person.dob)}–${year(person.dod)}` : "In memory"}
          </text>
        )}
      </g>
    </g>
  );
}

export const PersonNode = memo(PersonNodeBase);
