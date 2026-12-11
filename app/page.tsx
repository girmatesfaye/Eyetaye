import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: "Eyetaye — Your Perspective. Your Influence.",
  description:
    "Eyetaye connects creators and businesses through content, influence, and creator-powered marketing campaigns.",
};

export default function Home() {
  return <LandingPage />;
}
