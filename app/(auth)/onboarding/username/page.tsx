import { redirect } from "next/navigation";

export default function LegacyOnboardingUsernamePage() {
  redirect("/onboarding/creator-profile");
}
