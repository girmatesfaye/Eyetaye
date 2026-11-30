export const publicCampaignAvailabilityWhere = (now: Date) => ({
  status: "LIVE" as const,
  endsAt: { gt: now },
});
