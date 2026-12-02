
import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: "KlipET | Clip. Post. Earn Verified ETB.",
  description:
    "Discover creator campaigns in Ethiopia, post short-form clips, and earn ETB from platform-verified views.",
};

export default function Home() {
  return <LandingPage />;
}
