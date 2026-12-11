"use client";

import { ageOn, formatDate, year } from "@/lib/model/dates";
import { Avatar } from "./Avatar";
import { firstNameOf, useTree } from "./context";
import styles from "./SideViews.module.css";

interface Event {
  date: string;
  id: string;
  partner?: string;
  title: string;
  detail: string;
}

export function TimelineView({ onGo }: { onGo(id: string): void }) {
  const { view, colorOf } = useTree();
  const events: Event[] = [];
  for (const p of view.people.values()) {
    if (p.access !== "full") continue;
    if (year(p.dob))
      events.push({ date: p.dob, id: p.id, title: p.kind === "pet" ? `${p.name} joined the family` : `${p.name} was born`, detail: p.birthPlace || p.city });
    if (p.dod) events.push({ date: p.dod, id: p.id, title: `${p.name} passed away`, detail: `Aged ${ageOn(p.dob, p.dod) ?? "unknown"}` });
  }
  for (const u of view.unions) {
    const [a, b] = u.partners.map((id) => view.people.get(id)!);
    if (u.date && a && b && a.access === "full" && b.access === "full") {
      events.push({
        date: u.date,
        id: a.id,
        partner: b.id,
        title: `${a.shortName || firstNameOf(a.name)} and ${b.shortName || firstNameOf(b.name)} married`,
        detail: u.place ?? "",
      });
    }
  }
  events.sort((x, y) => x.date.localeCompare(y.date));

  let decade = "";
  return (
    <div className={styles.wrap}>
      <header className={styles.header}>
        <h2>Family timeline</h2>
        <p>{events.length ? `${events.length} moments from ${year(events[0].date)} to today` : "Add birth dates to see your family’s story here."}</p>
      </header>
      <div className={styles.timeline}>
        {events.map((e, i) => {
          const d = `${e.date.slice(0, 3)}0s`;
          const heading = d !== decade;
          decade = d;
          const person = view.people.get(e.id)!;
          const partner = e.partner ? view.people.get(e.partner) : undefined;
          return (
            <div key={`${e.id}-${e.date}-${i}`}>
              {heading && <div className={styles.decade}>{d}</div>}
              <div className={`${styles.event} ${colorOf(e.id)}`} style={{ animationDelay: `${Math.min(i, 20) * 40}ms` }}>
                <span className={styles.when}>{formatDate(e.date, "month")}</span>
                <span className={styles.dot} />
                <button onClick={() => onGo(e.id)}>
                  <Avatar person={person} size="md" />
                  {partner && <Avatar person={partner} size="md" />}
                  <span>
                    <b>{e.title}</b>
                    <small>{e.detail}</small>
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
