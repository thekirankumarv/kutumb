import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kutumb · Family tree",
    short_name: "Kutumb",
    description: "Your family tree, built together and saved in your own Google Drive.",
    id: "/tree",
    start_url: "/tree",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#141a2e",
    theme_color: "#141a2e",
    categories: ["lifestyle", "social"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
