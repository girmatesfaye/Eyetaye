import type { Metadata } from "next";
import { IndustryLandingPage } from "@/components/landing/industry-landing-page";

export const metadata: Metadata = {
  title: "For Brands",
  description: "Launch creator campaigns, review clips, and track verified performance in ETB.",
};

export default function BrandCampaignsPage() {
  return <IndustryLandingPage industryKey="brands" />;
}