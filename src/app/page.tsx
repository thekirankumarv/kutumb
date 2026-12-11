import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Support } from "@/components/Support";
import { COFFEE, REPO } from "@/lib/site";
import styles from "./page.module.css";

const NODES = [
  { x: 150, y: 60, c: "pat", t: "Dada" },
  { x: 250, y: 60, c: "pat", t: "Dadi" },
  { x: 430, y: 60, c: "mat", t: "Nana" },
  { x: 530, y: 60, c: "mat", t: "Nani" },
  { x: 200, y: 200, c: "pat", t: "Papa" },
  { x: 330, y: 200, c: "mat", t: "Maa" },
  { x: 480, y: 200, c: "mat", t: "Mama" },
  { x: 260, y: 340, c: "core", t: "You" },
  { x: 380, y: 340, c: "inl", t: "Patni" },
  { x: 540, y: 340, c: "mat", t: "Mameri behen" },
];

const LINKS = [
  "M200,60 C200,140 200,140 200,200",
  "M480,60 C480,140 330,120 330,200",
  "M480,60 C480,140 480,120 480,200",
  "M265,200 C265,280 260,260 260,340",
  "M480,200 C480,280 540,260 540,340",
];

const FEATURES = [
  ["Auto-arrange", "Add people in any order. The tree lays itself out by generation, keeps couples together and puts each family’s children side by side."],
  ["Relation finder", "Pick any two people and see the path between them, with the name your family actually uses."],
  ["Places", "See where everyone lives today, grouped by country and city."],
  ["Timeline", "Births, weddings and the people you’ve lost, decade by decade."],
  ["Birthdays", "The next few birthdays sit in the corner so nobody is forgotten."],
  ["Trash and undo", "Removed people go to trash and every change can be undone, so a mistake is never permanent."],
  ["Suggestions", "Relatives who can only view can still suggest a fix. The branch owner approves it."],
  ["Pets", "Bruno belongs in the family photo too."],
];

export default function Home() {
  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <Logo />
        <nav>
          <a href={REPO} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <Link className="btn" href="/tree">
            Sign in
          </Link>
        </nav>
      </header>

      <section className={styles.hero}>
        <div className={styles.copy}>
          <p className="label">Kutumb · कुटुम्ब · family</p>
          <h1>One family tree, built together, understood by every generation.</h1>
          <p className={styles.lead}>
            Add grandparents, cousins, in-laws and pets on a living canvas. Tap anyone to see who they are to you, in Hindi or English. Each family branch lives
            in its keeper’s own Google Drive, so it’s free and nobody can change a branch they don’t own.
          </p>
          <div className={styles.ctas}>
            <Link className="btn primary lg" href="/demo">
              Explore the demo family
            </Link>
            <Link className="btn lg" href="/tree">
              Start your tree
            </Link>
          </div>
        </div>
        <figure className={`${styles.art} comic`} aria-label="A small family tree drawn with relation names">
          <svg viewBox="0 0 680 420" role="img" aria-hidden="true">
            {LINKS.map((d, i) => (
              <path key={d} d={d} className={styles.link} style={{ animationDelay: `${300 + i * 140}ms` }} pathLength={1} />
            ))}
            <path d="M150,60 L250,60 M430,60 L530,60 M200,200 L330,200 M260,340 L380,340" className={styles.marriage} />
            {NODES.map((n, i) => (
              <g key={n.t} transform={`translate(${n.x},${n.y})`} className={`s-${n.c}`}>
                <g className={styles.node} style={{ animationDelay: `${i * 90}ms` }}>
                  <circle r={30} className={styles.ring} />
                  <circle r={24} className={styles.face} />
                  <text y={50} textAnchor="middle" className={styles.tag}>
                    {n.t}
                  </text>
                </g>
              </g>
            ))}
          </svg>
        </figure>
      </section>

      <section className={styles.band}>
        <div className={styles.split}>
          <div>
            <h2>Branches, not one big file anyone can break</h2>
            <p>
              Your father’s side, your mother’s side and your wife’s family are separate branches. Each has an owner who chooses who can view or edit it. Your
              brother can add his in-laws in his own branch, and they appear in your tree too. Relatives you haven’t shared a branch with see a locked card
              instead.
            </p>
          </div>
          <ul className={styles.roles}>
            <li className="comic">
              <span className="status owner">Owner</span>
              Shares the branch and approves suggestions
            </li>
            <li className="comic">
              <span className="status editor">Editor</span>
              Adds and edits people; removals go to trash
            </li>
            <li className="comic">
              <span className="status">Viewer</span>
              Browses the tree and suggests fixes
            </li>
          </ul>
        </div>
      </section>

      <section className={styles.features}>
        <h2>Everything a family needs to remember</h2>
        <div className={styles.grid}>
          {FEATURES.map(([title, text]) => (
            <article key={title} className="comic">
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.final}>
        <h2>Free, private and yours</h2>
        <p>No database, no subscription. Your tree is a set of files in Google Drive that you can see, back up and delete at any time.</p>
        <Link className="btn primary lg" href="/demo">
          Try it now
        </Link>
      </section>

      <div className={styles.supportWrap}>
        <Support />
      </div>

      <footer className={styles.footer}>
        <span className={styles.mark}>
          <Logo label={false} /> Kutumb · MIT License · Kiran Kumar V
        </span>
        <span className={styles.links}>
          <a href={REPO} target="_blank" rel="noopener noreferrer">
            Source
          </a>
          <Link href="/privacy">Privacy</Link>
          <a href={COFFEE} target="_blank" rel="noopener noreferrer">
            Buy me a coffee
          </a>
        </span>
      </footer>
    </div>
  );
}
