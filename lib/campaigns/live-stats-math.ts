// Pure integer-santim helper for estimating live clip earnings and min-view progress before campaign settlement.

export interface LiveSubmissionEstimateInput {
  baselineViews: number | null;
  latestViews: number | null;
  minViews: number;
  flatFeeSantim: number;
  cpmSantim: number | null;
  capPerPostSantim: number | null;
}

export interface LiveSubmissionEstimate {
  currentViews: number;
  gainedViews: number;
  viewsRemaining: number;
  minViewsProgressPct: number;
  meetsMinViews: boolean;
  estimatedSantim: number;
}

export function estimateSubmissionEarningsSantim(
  input: LiveSubmissionEstimateInput,
): LiveSubmissionEstimate {
  const baseline = Math.max(0, input.baselineViews ?? 0);
  const currentViews = Math.max(baseline, input.latestViews ?? baseline);
  const gainedViews = Math.max(0, currentViews - baseline);
  const minViews = Math.max(1, input.minViews);
  const viewsRemaining = Math.max(0, input.minViews - currentViews);
  const meetsMinViews = currentViews >= input.minViews;
  const minViewsProgressPct = Math.min(100, Math.round((currentViews / minViews) * 100));

  if (!meetsMinViews) {
    return {
      currentViews,
      gainedViews,
      viewsRemaining,
      minViewsProgressPct,
      meetsMinViews,
      estimatedSantim: 0,
    };
  }

  let estimatedSantim = input.flatFeeSantim;
  if (input.cpmSantim && input.cpmSantim > 0) {
    estimatedSantim += Math.floor((gainedViews * input.cpmSantim) / 1000);
  }
  if (input.capPerPostSantim !== null) {
    estimatedSantim = Math.min(estimatedSantim, input.capPerPostSantim);
  }

  return {
    currentViews,
    gainedViews,
    viewsRemaining,
    minViewsProgressPct,
    meetsMinViews,
    estimatedSantim: Math.max(0, estimatedSantim),
  };
}

