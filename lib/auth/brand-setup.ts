// Returns the next setup route for a brand account that has not finished onboarding.
export function getBrandSetupDestination(user: {
  role: string;
  name: string | null;
  onboardingCompletedAt: Date | null;
}): string | null {
  if (user.role !== "BRAND") return null;
  if (user.onboardingCompletedAt) return "/brand";
  return user.name ? "/onboarding/company" : "/onboarding/name";
}
