import type { ReactNode } from "react";
import { CreatorShell } from "@/components/layout/creator-shell";

export default function CreatorLayout({ children }: { children: ReactNode }) {
  return <CreatorShell>{children}</CreatorShell>;
}