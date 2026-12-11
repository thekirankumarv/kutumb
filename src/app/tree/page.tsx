import type { Metadata } from "next";
import { DriveApp } from "@/components/tree/DriveApp";

export const metadata: Metadata = {
  title: "Your tree",
  description: "Sign in with Google to build your family tree in your own Google Drive.",
};

export default async function TreePage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const { open } = await searchParams;
  return <DriveApp openId={open && /^[\w-]{10,}$/.test(open) ? open : undefined} />;
}
