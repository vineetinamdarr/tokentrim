import {
  MODELS,
  ModelSpec,
  ProviderId,
  QualityRequirement,
  TaskType,
  getModelById,
  maxAllowedTier,
} from './models';

export interface WorkloadLineInput {
  id: string;
  label: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  cachedPrefixPct: number;
  batchEligiblePct: number;
}

export interface ModelOptionComparison {
  modelId: string;
  modelName: string;
  providerLabel: string;
  monthlyCost: number;
  qualityTier: 1 | 2 | 3;
  tradeOff: string;
}

export interface LineOptimizationResult {
  lineId: string;
  label: string;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  currentMonthlyCost: number;
  downgradeSavings: number;
  cachingSavings: number;
  batchSavings: number;
  routingSavings: number;
  meterlineCommittedSavings: number;
  optimisedMonthlyCostBeforeMeterline: number;
  optimisedMonthlyCostWithMeterline: number;
  totalMonthlySavingsBeforeMeterline: number;
  totalMonthlySavingsWithMeterline: number;
  reason: string;
  topThreeOptions: ModelOptionComparison[];
  routingAssumedPct: number;
  routingTargetModelName: string | null;
}

export interface PortfolioOptimizationResult {
  lines: LineOptimizationResult[];
  currentMonthlySpend: number;
  optimisedMonthlySpend: number;
  optimisedMonthlySpendWithMeterline: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  totalMonthlySavingsWithMeterline: number;
  totalAnnualSavingsWithMeterline: number;
  leverTotals: {
    downgrade: number;
    caching: number;
    batch: number;
    routing: number;
    meterlineCommitted: number;
  };
  methodologyNotes: string[];
}

export function calculateRawMonthlyCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number
): number {
  const totalInputTokens = Math.max(0, requestsPerMonth) * Math.max(0, avgInputTokens);
  const totalOutputTokens = Math.max(0, requestsPerMonth) * Math.max(0, avgOutputTokens);
  const inputCost = (totalInputTokens / 1_000_000) * model.inputPer1M;
  const outputCost = (totalOutputTokens / 1_000_000) * model.outputPer1M;
  return inputCost + outputCost;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

export function optimizeWorkload(lines: WorkloadLineInput[]): PortfolioOptimizationResult {
  const lineResults: LineOptimizationResult[] = lines.map((line) => {
    const currentModel = getModelById(line.modelId) ?? MODELS[0];
    const reqs = Math.max(0, line.requestsPerMonth);
    const inTok = Math.max(0, line.avgInputTokens);
    const outTok = Math.max(0, line.avgOutputTokens);
    const cacheShare = clampPct(line.cachedPrefixPct) / 100;
    const batchShare = clampPct(line.batchEligiblePct) / 100;

    const currentMonthlyCost = calculateRawMonthlyCost(currentModel, reqs, inTok, outTok);

    const allowedTier = maxAllowedTier(line.qualityRequirement);
    const eligibleModels = MODELS.filter(
      (m) => m.tiersByTask[line.taskType] <= allowedTier
    ).sort(
      (a, b) =>
        calculateRawMonthlyCost(a, reqs, inTok, outTok) -
        calculateRawMonthlyCost(b, reqs, inTok, outTok)
    );

    const cheapestEligible = eligibleModels[0] ?? currentModel;
    const cheapestEligibleCost = calculateRawMonthlyCost(cheapestEligible, reqs, inTok, outTok);

    const recommendedModel =
      cheapestEligibleCost < currentMonthlyCost ? cheapestEligible : currentModel;

    // 1. Model Downgrade
    const postDowngradeCost = calculateRawMonthlyCost(recommendedModel, reqs, inTok, outTok);
    const downgradeSavings = Math.max(0, currentMonthlyCost - postDowngradeCost);

    // 2. Prompt Caching (evaluated strictly on recommendedModel)
    const totalInputTokens = reqs * inTok;
    const prefixTokens = totalInputTokens * cacheShare;
    const cachedHitTokens = prefixTokens * 0.95;
    const cacheWriteTokens = prefixTokens * 0.05;

    const basePrefixInputCost = (prefixTokens / 1_000_000) * recommendedModel.inputPer1M;
    const cachedPrefixInputCost =
      (cachedHitTokens / 1_000_000) *
        recommendedModel.inputPer1M *
        recommendedModel.cacheReadMultiplier +
      (cacheWriteTokens / 1_000_000) *
        recommendedModel.inputPer1M *
        recommendedModel.cacheWriteMultiplier;

    const cachingSavings =
      cacheShare > 0 && recommendedModel.cacheReadMultiplier < 1
        ? Math.max(0, basePrefixInputCost - cachedPrefixInputCost)
        : 0;
    const postCachingCost = Math.max(0, postDowngradeCost - cachingSavings);

    // 3. Batch Pricing (applied to batchEligiblePct of postCachingCost)
    const batchSavings =
      batchShare > 0 && recommendedModel.batchDiscount > 0
        ? postCachingCost * batchShare * recommendedModel.batchDiscount
        : 0;
    const postBatchCost = Math.max(0, postCachingCost - batchSavings);

    // 4. Smart Routing (40% of real-time non-batch traffic routed to cheapest Tier 3 model when recTier < 3)
    const smallRouterModel = [...MODELS]
      .filter((m) => m.tiersByTask[line.taskType] === 3)
      .sort(
        (a, b) =>
          calculateRawMonthlyCost(a, reqs, inTok, outTok) -
          calculateRawMonthlyCost(b, reqs, inTok, outTok)
      )[0];

    let routingSavings = 0;
    let routingAssumedPct = 0;
    let routingTargetModelName: string | null = null;

    const recTier = recommendedModel.tiersByTask[line.taskType];
    const realtimeShare = 1 - batchShare;

    if (recTier < 3 && realtimeShare > 0 && smallRouterModel) {
      const smallCostFull = calculateRawMonthlyCost(smallRouterModel, reqs, inTok, outTok);
      const realtimeCostOnRec = postCachingCost * realtimeShare;
      const realtimeCostOnSmall = smallCostFull * realtimeShare;
      if (realtimeCostOnSmall < realtimeCostOnRec) {
        routingAssumedPct = 40;
        routingSavings = (realtimeCostOnRec - realtimeCostOnSmall) * 0.4;
        routingTargetModelName = smallRouterModel.name;
      }
    }

    const optimisedMonthlyCostBeforeMeterline = Math.max(0, postBatchCost - routingSavings);

    // 5. Meterline Committed Capacity (flat 20% off post-lever spend)
    const meterlineCommittedSavings = optimisedMonthlyCostBeforeMeterline * 0.2;
    const optimisedMonthlyCostWithMeterline = Math.max(
      0,
      optimisedMonthlyCostBeforeMeterline - meterlineCommittedSavings
    );

    const candidatePool = eligibleModels.length > 0 ? eligibleModels : [currentModel];
    const topThreeOptions: ModelOptionComparison[] = candidatePool.slice(0, 3).map((m) => {
      const cost = calculateRawMonthlyCost(m, reqs, inTok, outTok);
      const tier = m.tiersByTask[line.taskType];
      const tierLabel = tier === 1 ? 'Tier 1 (Frontier)' : tier === 2 ? 'Tier 2 (Mid)' : 'Tier 3 (Small)';
      return {
        modelId: m.id,
        modelName: m.name,
        providerLabel: m.providerLabel,
        monthlyCost: cost,
        qualityTier: tier,
        tradeOff: tierLabel + ' — ' + m.benchmarkNote,
      };
    });

    const reasonParts: string[] = [];
    if (recommendedModel.id !== currentModel.id) {
      reasonParts.push(
        'Switching from ' +
          currentModel.name +
          ' to ' +
          recommendedModel.name +
          ' preserves Tier ' +
          recommendedModel.tiersByTask[line.taskType] +
          ' quality for ' +
          line.taskType +
          ' at ' +
          Math.round((downgradeSavings / Math.max(0.01, currentMonthlyCost)) * 100) +
          '% lower base token cost'
      );
    } else {
      reasonParts.push(
        currentModel.name + ' is already the most cost-effective model for your ' + line.taskType + ' quality bar'
      );
    }
    if (cachingSavings > 0) {
      reasonParts.push('prefix caching cuts repeated system-prompt input spend');
    }
    if (batchSavings > 0) {
      reasonParts.push('batch API discounts ' + Math.round(batchShare * 100) + '% of async traffic');
    }
    if (routingSavings > 0 && routingTargetModelName) {
      reasonParts.push(
        'routing 40% of simple real-time queries to ' + routingTargetModelName + ' trims tail spend'
      );
    }

    return {
      lineId: line.id,
      label: line.label || line.taskType + ' workload',
      currentModel,
      recommendedModel,
      currentMonthlyCost,
      downgradeSavings,
      cachingSavings,
      batchSavings,
      routingSavings,
      meterlineCommittedSavings,
      optimisedMonthlyCostBeforeMeterline,
      optimisedMonthlyCostWithMeterline,
      totalMonthlySavingsBeforeMeterline: Math.max(
        0,
        currentMonthlyCost - optimisedMonthlyCostBeforeMeterline
      ),
      totalMonthlySavingsWithMeterline: Math.max(
        0,
        currentMonthlyCost - optimisedMonthlyCostWithMeterline
      ),
      reason: reasonParts.join(', ') + '.',
      topThreeOptions,
      routingAssumedPct,
      routingTargetModelName,
    };
  });

  const currentMonthlySpend = lineResults.reduce((acc, l) => acc + l.currentMonthlyCost, 0);
  const optimisedMonthlySpend = lineResults.reduce(
    (acc, l) => acc + l.optimisedMonthlyCostBeforeMeterline,
    0
  );
  const optimisedMonthlySpendWithMeterline = lineResults.reduce(
    (acc, l) => acc + l.optimisedMonthlyCostWithMeterline,
    0
  );

  const leverTotals = {
    downgrade: lineResults.reduce((acc, l) => acc + l.downgradeSavings, 0),
    caching: lineResults.reduce((acc, l) => acc + l.cachingSavings, 0),
    batch: lineResults.reduce((acc, l) => acc + l.batchSavings, 0),
    routing: lineResults.reduce((acc, l) => acc + l.routingSavings, 0),
    meterlineCommitted: lineResults.reduce((acc, l) => acc + l.meterlineCommittedSavings, 0),
  };

  const totalMonthlySavings = Math.max(0, currentMonthlySpend - optimisedMonthlySpend);
  const totalMonthlySavingsWithMeterline = Math.max(
    0,
    currentMonthlySpend - optimisedMonthlySpendWithMeterline
  );

  return {
    lines: lineResults,
    currentMonthlySpend,
    optimisedMonthlySpend,
    optimisedMonthlySpendWithMeterline,
    totalMonthlySavings,
    totalAnnualSavings: totalMonthlySavings * 12,
    totalMonthlySavingsWithMeterline,
    totalAnnualSavingsWithMeterline: totalMonthlySavingsWithMeterline * 12,
    leverTotals,
    methodologyNotes: [
      'Levers are applied sequentially (Downgrade -> Prompt Caching -> Batch Pricing -> Smart Routing -> Meterline 20% Committed Discount) so savings are never double-counted.',
      'Prompt caching assumes a 95% cache hit rate on the user-specified repeated prefix share using each provider cache read/write multipliers.',
      'Smart routing assumes 40% of remaining real-time (non-batched) requests on Tier 1/2 models are routine queries safely handled by the cheapest Tier 3 model for that task.',
      'Meterline committed capacity models a flat 20% discount on post-optimization residual spend.',
    ],
  };
}
