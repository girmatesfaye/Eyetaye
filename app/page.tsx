import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: "eyeta — Your Perspective. Your Influence.",
  description:
    "eyeta connects creators and businesses through content, influence, and creator-powered marketing campaigns.",
};

export default function Home() {
  return <LandingPage />;
}
