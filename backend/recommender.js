import {
  queryPlans,
  getRatesForPlans,
  getNetworks,
  getBenefitsForPlans,
  createLookupMap,
  createSingleLookupMap
} from './data-loader.js';

/**
 * Calculate monthly premium for a user based on age and family composition
 */
function calculatePremium(planRates, age, familySize) {
  if (!planRates || planRates.length === 0) return null;

  // Find rate for the user's age or closest match
  let ageRate = planRates.find(r => {
    const rateAge = r.Age;
    if (typeof rateAge === 'string' && rateAge.includes('-')) {
      const [min, max] = rateAge.split('-').map(x => parseInt(x));
      return age >= min && age <= max;
    }
    return parseInt(rateAge) === age;
  });

  // If exact age not found, find closest age
  if (!ageRate) {
    const sortedRates = planRates
      .map(r => ({ ...r, numAge: parseInt(r.Age) }))
      .filter(r => !isNaN(r.numAge))
      .sort((a, b) => Math.abs(a.numAge - age) - Math.abs(b.numAge - age));

    if (sortedRates.length > 0) {
      ageRate = sortedRates[0];
    }
  }

  if (!ageRate || !ageRate.IndividualRate) {
    return null;
  }

  // Parse the rate
  const basePremium = parseFloat(ageRate.IndividualRate);
  if (isNaN(basePremium)) return null;

  // For simplicity, multiply individual rate by family size with diminishing returns
  const familyMultiplier = familySize > 1 ? Math.min(familySize * 0.9, 3) : 1;

  return Math.round(basePremium * familyMultiplier * 100) / 100;
}

/**
 * Calculate a score for a plan based on user preferences
 */
function scorePlan(plan, premium, userPrefs, networkInfo) {
  let score = 0;

  // Price factor (lower is better)
  if (premium && userPrefs.budget) {
    const priceRatio = premium / userPrefs.budget;
    if (priceRatio <= 1) {
      score += 40 * (1 - priceRatio); // Max 40 points for being under budget
    } else {
      score -= 20 * (priceRatio - 1); // Penalty for being over budget
    }
  }

  // Metal level preference (if specified)
  if (userPrefs.metalLevel && plan.MetalLevel === userPrefs.metalLevel) {
    score += 20;
  }

  // Plan type preference
  if (userPrefs.planType && plan.PlanType === userPrefs.planType) {
    score += 15;
  }

  // Dental coverage preference
  const isDental = plan.DentalOnlyPlan === 'Yes' || plan.DentalOnlyPlan === 'true';
  if (userPrefs.dentalOnly && isDental) {
    score += 15;
  }

  // Network availability bonus
  if (networkInfo && networkInfo.NetworkURL) {
    score += 10;
  }

  // New plan bonus
  if (plan.IsNewPlan !== 'Existing') {
    score += 5;
  }

  return Math.max(0, score);
}

/**
 * Get plan recommendations based on user input
 */
export function getRecommendations(userInput) {
  const { stateCode, age, familySize, budget, preferences } = userInput;

  console.log('Getting recommendations for:', { stateCode, age, familySize, budget });

  // Step 1: Query plans for the state
  const { plans, serviceAreas } = queryPlans(stateCode, {
    dentalOnly: preferences?.dentalOnly
  });

  if (plans.length === 0) {
    return [];
  }

  console.log(`Processing ${plans.length} plans...`);

  // Step 2: Get rates for all plans
  const planIds = plans.map(p => p.PlanId);
  const rates = getRatesForPlans(planIds);
  const ratesMap = createLookupMap(rates, 'PlanId');

  // Step 3: Get networks
  const networkIds = [...new Set(plans.map(p => p.NetworkId).filter(Boolean))];
  const networks = getNetworks(networkIds);
  const networksMap = createSingleLookupMap(networks, 'NetworkId');

  // Step 4: Calculate premiums and scores
  const scoredPlans = plans.map(plan => {
    const planRates = ratesMap.get(plan.PlanId) || [];
    const premium = calculatePremium(planRates, age, familySize);
    const networkInfo = networksMap.get(plan.NetworkId);

    const score = scorePlan(plan, premium, { budget, ...preferences }, networkInfo);

    return {
      ...plan,
      premium,
      score,
      networkName: networkInfo?.NetworkName,
      networkURL: networkInfo?.NetworkURL
    };
  }).filter(plan => plan.premium !== null); // Remove plans without rate data

  // Step 5: Sort by score and return top results
  scoredPlans.sort((a, b) => b.score - a.score);

  console.log(`Returning top ${Math.min(10, scoredPlans.length)} plans`);
  return scoredPlans.slice(0, 10);
}

/**
 * Get detailed information about specific plans (for comparison)
 */
export function getPlanDetails(planIds) {
  const benefits = getBenefitsForPlans(planIds);
  const benefitsMap = createLookupMap(benefits, 'PlanId');

  return {
    benefits: benefitsMap
  };
}
