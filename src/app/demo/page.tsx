import type { Metadata } from "next";
import { DemoApp } from "@/components/tree/DemoApp";

export const metadata: Metadata = {
  title: "Demo",
  description: "Explore a sample family tree and switch between relatives to see what each of them can see and change.",
};

export default function DemoPage() {
  return <DemoApp />;
}
