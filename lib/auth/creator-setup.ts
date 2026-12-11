// Returns the optional profile setup route until a creator completes or skips it.
export function getCreatorSetupDestination(user: {
  role: string;
  onboardingCompletedAt: Date | null;
}): string | null {
  return user.role === "CREATOR" && !user.onboardingCompletedAt
    ? "/onboarding/creator-profile"
    : null;
}
