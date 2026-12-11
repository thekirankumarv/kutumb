import { AUTHOR } from "@/lib/site";
import styles from "./Support.module.css";

export function Support() {
  return (
    <section className={`${styles.support} comic`} aria-labelledby="support-title">
      <svg className={styles.cup} viewBox="0 0 64 64" aria-hidden="true">
        <path className={styles.steam} d="M24 14c-3-4 3-6 0-10M32 14c-3-4 3-6 0-10M40 14c-3-4 3-6 0-10" />
        <path className={styles.mug} d="M12 22h36v18a14 14 0 0 1-14 14h-8a14 14 0 0 1-14-14z" />
        <path className={styles.handle} d="M48 27h4a7 7 0 0 1 0 14h-5" />
        <path className={styles.saucer} d="M8 58h44" />
      </svg>
      <div className={styles.copy}>
        <h2 id="support-title">Kutumb is free, and it stays free</h2>
        <p>
          I’m {AUTHOR.name}. I built Kutumb so my family could keep our stories in one place. If it helps yours, a cup of chai keeps it growing: new features,
          fixes and kinship names from more languages.
        </p>
        <div className={styles.actions}>
          <a className={`btn lg ${styles.coffee}`} href={AUTHOR.coffee} target="_blank" rel="noreferrer">
            Buy me a coffee
          </a>
          <a href={AUTHOR.site} target="_blank" rel="noreferrer">
            Portfolio
          </a>
          <a href={AUTHOR.github} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href={AUTHOR.linkedin} target="_blank" rel="noreferrer">
            LinkedIn
          </a>
        </div>
      </div>
    </section>
  );
}
