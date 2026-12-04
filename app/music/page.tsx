import type { Metadata } from "next";
import { IndustryLandingPage } from "@/components/landing/industry-landing-page";

export const metadata: Metadata = {
  title: "Music Campaigns",
  description: "Find music campaigns, create short-form edits, and earn ETB on verified views.",
};

export default function MusicCampaignsPage() {
  return <IndustryLandingPage industryKey="music" />;
}