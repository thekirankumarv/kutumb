import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { REPO } from "@/lib/site";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How Kutumb handles your family tree and your Google account.",
};

export default function PrivacyPage() {
  return (
    <main className={styles.page}>
      <Link href="/" aria-label="Kutumb home">
        <Logo />
      </Link>
      <article className={`${styles.doc} comic`}>
        <h1>Privacy</h1>
        <p className={styles.updated}>Last updated 11 December 2026</p>

        <h2>The short version</h2>
        <p>
          Kutumb has no server and no database. Your family tree is stored as files in your own Google Drive, and in the Drive accounts of relatives who keep
          other branches. Nobody who runs Kutumb can see your tree.
        </p>

        <h2>What Kutumb accesses in Google</h2>
        <ul>
          <li>
            <b>Files it creates or that you pick</b> (<code>drive.file</code>). Kutumb creates a <code>Kutumb</code> folder with one JSON file per family
            branch. It cannot see any other file in your Drive.
          </li>
          <li>
            <b>Its own hidden app data</b> (<code>drive.appdata</code>). Kutumb saves one small setting there: which person in the tree is you.
          </li>
          <li>
            <b>Your name and email address</b>, so the activity log can show who made a change, and so you can share a branch with relatives.
          </li>
        </ul>

        <h2>What is stored, and where</h2>
        <p>
          Names, dates, places, notes and photos you add are written to the branch file in the branch owner’s Google Drive. Sharing a branch uses Google Drive’s
          own sharing, and suggestions from viewers are stored as Drive comments on that file. The branch file also keeps a sharing history: the email addresses
          the owner invited, when, and with what access. People you hide from others are moved to a separate file only you can open. Your browser keeps your
          Google sign-in (for up to an hour at a time), your name and email so it can offer “Continue as”, your display preferences and any positions you drag
          people to. Signing out clears the sign-in and the remembered account.
        </p>

        <h2>What Kutumb does not do</h2>
        <ul>
          <li>No analytics, advertising or tracking.</li>
          <li>No copies of your data on any server, and no selling or sharing of data.</li>
          <li>
            Google user data is used only to show and edit your family tree, in line with the Google API Services User Data Policy, including its Limited Use
            requirements.
          </li>
        </ul>

        <h2>Removing your data</h2>
        <p>
          Delete the <code>Kutumb</code> folder from your Google Drive to remove your branches, and remove Kutumb’s access at{" "}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
            myaccount.google.com/permissions
          </a>
          . Branches owned by relatives stay in their Drive.
        </p>

        <h2>Contact</h2>
        <p>
          Questions or requests: open an issue on{" "}
          <a href={`${REPO}/issues`} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          .
        </p>
      </article>
    </main>
  );
}
