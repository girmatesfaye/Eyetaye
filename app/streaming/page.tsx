import type { Metadata } from "next";
import { IndustryLandingPage } from "@/components/landing/industry-landing-page";

export const metadata: Metadata = {
  title: "Streaming Campaigns",
  description: "Turn standout stream moments into short-form clips and earn on verified views on EYETAYE.",
};

export default function StreamingCampaignsPage() {
  return <IndustryLandingPage industryKey="streaming" />;
}
