<div align="center">

<img src="src/app/icon.svg" width="72" alt="Kutumb logo" />

# Kutumb

**A family tree for every generation, built together and stored in your own Google Drive.**

Tap anyone to see who they are to you, in Hindi or English. Each family branch belongs to the relative who keeps it, so nobody can change a branch they don’t own.

[Live site](https://kutumb-family.vercel.app) · [Try the demo](https://kutumb-family.vercel.app/demo) · [Walkthrough video](docs/walkthrough.mp4)

<img src="docs/walkthrough.gif" alt="Kutumb walkthrough: opening a profile, finding a relation, switching relatives and adding a child" width="860" />

</div>

## Why Kutumb

Family trees fall apart in two ways. Younger relatives can’t work out who anyone is, and one shared file means anyone can break everyone’s work. Kutumb fixes both.

- **Relations, named properly.** Every card says who that person is to you: Dada, Nani, Mama, Bua, Bhabhi, Mameri behen. Switch to English for Grandfather, Uncle or Cousin.
- **Branches with keepers.** Your father’s side, your mother’s side and your wife’s family are separate branches. Each one has an owner who decides who can view or edit it. Relatives without access see a locked card with just the branch name.
- **Everyone sees the tree from their own side.** When your brother signs in, he is “You”, you are his Bhai and your wife is his Bhabhi. Nothing is copied, so the tree never goes out of sync.
- **Free to run.** There is no database and no server. Each branch is a JSON file in its owner’s Google Drive.

## Screenshots

|                                                                                      |                                                                       |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| ![Family tree canvas](docs/screenshots/tree.png)                                     | ![Profile card](docs/screenshots/profile.png)                         |
| **Canvas.** Generations in rows, couples together, each side in its own colour.      | **Profile.** Details, notes and the relation from your side.          |
| ![Relation finder](docs/screenshots/relation-finder.png)                             | ![Branches seen by a brother](docs/screenshots/branches.png)          |
| **Relation finder.** The path between any two people.                                | **Branches.** What your brother sees, with your wife’s family locked. |
| ![Approvals](docs/screenshots/approvals.png)                                         | ![Sharing a branch](docs/screenshots/share.png)                       |
| **Approvals.** Viewers suggest fixes and the owner approves them.                    | **Sharing.** Viewer or editor access for each branch.                 |
| ![Remembering someone who passed away](docs/screenshots/memorial.png)                | ![Support section](docs/screenshots/support.png)                      |
| **In loving memory.** A dotted ring and their dates for people who have passed away. | **Free forever.** Support the project with a coffee.                  |
| ![Places](docs/screenshots/places.png)                                               | ![Timeline](docs/screenshots/timeline.png)                            |
| **Places.** Where everyone lives.                                                    | **Timeline.** Births, weddings and losses by decade.                  |

<p align="center">
  <img src="docs/screenshots/mobile-tree.png" width="200" alt="Tree on a phone" />
  <img src="docs/screenshots/mobile-profile.png" width="200" alt="Profile on a phone" />
  <img src="docs/screenshots/mobile-finder.png" width="200" alt="Relation finder on a phone" />
  <img src="docs/screenshots/dark.png" width="420" alt="Dark mode" />
</p>

## Features

- Infinite canvas with pan, pinch and scroll zoom, and smooth animations.
- **Auto-arrange.** The tree lays itself out by generation, keeps couples side by side, keeps siblings together in age order and places in-law families above the person who married in. Drag anyone to adjust your own view; **Tidy** puts everything back.
- Add parents, partners, children and pets from any profile card, with name, gender, birth and passing dates, birthplace, city, country, work, notes and a photo.
- Relation finder with a highlighted path and kinship names in Hindi or English.
- “See the tree from their side” relabels everyone from another relative’s point of view.
- Search by name, city, country or relation (try “Mama” or “Toronto”).
- Places and Timeline views, plus upcoming birthdays.
- Activity log with undo, a trash for removed people, suggestions from viewers and access requests.
- Light and dark themes, keyboard support and reduced-motion support.

## How sharing works

```
  Sharma family            Verma family             Iyer family
  owner: you               owner: your Mama         owner: your wife
  Dada → Papa → you        Nana → Mama → cousins    her parents
        │                        │                        │
        └── joins at Maa ────────┘   joins at your wife ──┘
```

| Role       | In Google Drive | What they can do                                                                |
| ---------- | --------------- | ------------------------------------------------------------------------------- |
| **Owner**  | Owner           | Everything, including sharing the branch and approving suggestions              |
| **Editor** | Writer          | Add and edit people. Removed people go to trash and every change can be undone. |
| **Viewer** | Commenter       | Browse the branch and suggest edits. Suggestions are stored as Drive comments.  |

- Every branch is its own Drive file, so Google enforces these roles even outside the app.
- **Share from one person down.** Pick someone in the middle of a branch and Kutumb turns them and their descendants into a new branch you own. It keeps the same audience, so nobody loses access.
- **Adding parents to someone who married in** starts a new branch for their family. Your brother can add his in-laws in his own branch, and they appear in your tree once he shares it.
- **People who married in stay visible** to everyone who can see their spouse, but only their name. Their own family’s details stay with their branch.

## Tech

- [Next.js 16](https://nextjs.org) App Router, React 19 and TypeScript.
- Hand-written SVG canvas with its own layered family layout (`src/lib/model/layout.ts`). No graph library is needed.
- Google Identity Services and the Drive v3 REST API, using the `drive.file` and `drive.appdata` scopes. The app only sees files it created or that you picked.
- CSS Modules with design tokens.
- Vitest for unit tests and Playwright for end-to-end tests.
- Hosted on Vercel.

```
src/
  app/                 routes: landing, /demo, /tree
  components/tree/     canvas, profile card, panels, dialogs, workspace
  lib/model/           pure domain logic: kinship, layout, branches, mutations
  lib/repo/            storage behind one interface: demo (in memory) and Google Drive
e2e/                   Playwright specs, run on desktop and phone sizes
```

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000/demo. The demo needs no setup and keeps everything in memory.

### Google Drive mode

1. In [Google Cloud Console](https://console.cloud.google.com), create a project and enable the **Google Drive API** and the **Google Picker API**.
2. Configure the OAuth consent screen. Add the scopes `drive.file` and `drive.appdata`.
3. Create an **OAuth client ID** of type _Web application_. Add your site and `http://localhost:3000` as authorised JavaScript origins.
4. Create an **API key** restricted to the Picker API.
5. Copy `.env.example` to `.env.local` and fill it in:

```bash
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
NEXT_PUBLIC_GOOGLE_API_KEY=your-picker-api-key
NEXT_PUBLIC_GOOGLE_APP_ID=your-project-number
NEXT_PUBLIC_SITE_URL=https://your-domain
```

## Scripts

| Command                | What it does                                   |
| ---------------------- | ---------------------------------------------- |
| `npm run dev`          | Start the dev server                           |
| `npm run build`        | Production build                               |
| `npm test`             | Unit tests (Vitest)                            |
| `npm run test:e2e`     | End-to-end tests on desktop and Pixel 7 sizes  |
| `npm run media`        | Refresh the README screenshots and walkthrough |
| `npm run lint`         | ESLint                                         |
| `npm run typecheck`    | TypeScript                                     |
| `npm run format:check` | Prettier                                       |

## Moving hosts and changing accounts

Your family data never lives on the website, only in Google Drive. That makes moves safe.

- **Moving to another host or domain.** Deploy the same code anywhere that runs Next.js. Add the new address to the OAuth client’s authorised JavaScript origins and set `NEXT_PUBLIC_SITE_URL`. Keep the **same Google Cloud project**: Drive links files and the saved “which one is you” to that project. If you ever must switch projects, everyone uses **Account → Open or re-link a branch file** once, and picks themselves again.
- **A relative changes their Google account.** In **Share**, remove the old address and invite the new one. Their access moves with the invite.
- **You change your own Google account.** Give the new account Editor access to each branch you own, then move ownership in Google Drive (Share → Transfer ownership). Sign in with the new account and re-link the files.
- **Backups.** **Account → Download backup** saves every branch you can see as one JSON file. The branch files themselves are plain JSON in the `Kutumb` folder of the owner’s Drive, and Drive keeps their version history.

## Privacy

- Kutumb has no backend.
- Your tree lives in your Google Drive and in the Drive accounts of relatives who own other branches.
- Which person is “you” is saved in your Drive’s hidden app data folder.

## Support

Kutumb is free. If it helps your family, you can [buy me a coffee](https://buymeacoffee.com/thekirankumarv). Made by [Kiran Kumar V](https://kirankumarv.vercel.app).

## License

[MIT](LICENSE)
