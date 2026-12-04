import type { Metadata } from "next";
import { IndustryLandingPage } from "@/components/landing/industry-landing-page";

export const metadata: Metadata = {
  title: "Gaming Campaigns",
  description: "Browse gaming creator campaigns and earn ETB for platform-verified views.",
};

export default function GamingCampaignsPage() {
  return <IndustryLandingPage industryKey="gaming" />;
}