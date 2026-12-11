import type { Metadata } from "next";
import { IndustryLandingPage } from "@/components/landing/industry-landing-page";

export const metadata: Metadata = {
  title: "Film Campaigns",
  description: "Discover film and entertainment briefs from Eyetaye campaigns.",
};

export default function MovieCampaignsPage() {
  return <IndustryLandingPage industryKey="movies" />;
}
