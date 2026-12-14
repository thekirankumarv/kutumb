"use client";

import { isDeceased } from "@/lib/model/dates";
import { Avatar } from "./Avatar";
import { firstNameOf, useTree } from "./context";
import styles from "./SideViews.module.css";

const CODES: Record<string, string> = {
  India: "IN",
  Canada: "CA",
  "United Kingdom": "GB",
  "United States": "US",
  Australia: "AU",
  Germany: "DE",
  Singapore: "SG",
  "United Arab Emirates": "AE",
  "New Zealand": "NZ",
  Nepal: "NP",
};

const tidy = (s: string) => s.trim().replace(/\s+/g, " ");

export function PlacesView({ onGo }: { onGo(id: string): void }) {
  const { view, colorOf } = useTree();
  const living = [...view.people.values()].filter((p) => p.access === "full" && !isDeceased(p));
  const byCountry = new Map<string, Map<string, typeof living>>();
  for (const p of living) {
    const country = tidy(p.country) || "Somewhere";
    const state = tidy(p.state ?? "");
    const city = [tidy(p.city), state].filter(Boolean).join(", ") || "City not added";
    const cities = byCountry.get(country) ?? new Map();
    const key = [...cities.keys()].find((c) => c.toLowerCase() === city.toLowerCase()) ?? city;
    cities.set(key, [...(cities.get(key) ?? []), p]);
    byCountry.set(country, cities);
  }
  const countries = [...byCountry].sort((a, b) => count(b[1]) - count(a[1]));
  let index = 0;

  return (
    <div className={styles.wrap}>
      <header className={styles.header}>
        <h2>Where everyone lives</h2>
        <p>
          {living.length} people and pets across {countries.length} {countries.length === 1 ? "country" : "countries"} in the branches you can see
        </p>
      </header>
      {countries.map(([country, cities], ci) => (
        <section key={country} className={styles.country} style={{ animationDelay: `${ci * 80}ms` }}>
          <h3>
            <span className={styles.code}>{CODES[country] ?? country.slice(0, 2).toUpperCase()}</span>
            {country}
            <span className={styles.count}>{count(cities)}</span>
          </h3>
          <div className={styles.cities}>
            {[...cities]
              .sort((a, b) => b[1].length - a[1].length)
              .map(([city, people]) => (
                <div key={city} className={`${styles.city} comic`} style={{ animationDelay: `${index++ * 50}ms` }}>
                  <h4>
                    {city}
                    <span className={styles.count}>{people.length}</span>
                  </h4>
                  <div className="chips">
                    {people.map((p) => (
                      <button key={p.id} className={`chip ${colorOf(p.id)}`} onClick={() => onGo(p.id)}>
                        <Avatar person={p} size="sm" />
                        {firstNameOf(p.name)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const count = (cities: Map<string, unknown[]>) => [...cities.values()].reduce((n, list) => n + list.length, 0);
