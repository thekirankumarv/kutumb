"use client";

import { useEffect } from "react";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, background: "var(--bg)" }}>
      <div className="comic" style={{ maxWidth: 420, padding: 28, display: "grid", gap: 14 }}>
        <h1 style={{ margin: 0, fontSize: 24 }}>Something went wrong on this screen</h1>
        <p style={{ margin: 0 }}>Changes you already saved are safe. Try again, and if it keeps happening, reload the page.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="btn primary" onClick={retry}>
            Try again
          </button>
          <button className="btn" onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      </div>
    </main>
  );
}
