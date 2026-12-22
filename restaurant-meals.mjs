export const MEAL_MACROS = ['calories', 'protein', 'carbs', 'fat'];
const maximums = {calories: 5000, protein: 500, carbs: 1000, fat: 500};

export function restaurantMealBudget(goals, eaten, mealsLeft) {
  if (!Number.isInteger(mealsLeft) || mealsLeft < 1 || mealsLeft > 4) throw Error('Choose how many meals you have left today.');
  return Object.fromEntries(MEAL_MACROS.map(key => {
    const remaining = Math.max(0, (Number(goals[key]) || 0) - (Number(eaten[key]) || 0));
    return [key, Math.min(maximums[key], Math.round(remaining / mealsLeft))];
  }));
}

export function safeNutritionSource(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function rankRestaurantMeals(items, budget, workout) {
  const ranked = [];
  const seen = new Set();
  for (const item of Array.isArray(items) ? items.slice(0, 8) : []) {
    const source = safeNutritionSource(item?.source);
    if (!source || typeof item.name !== 'string' || !item.name.trim() || item.name.length > 140 ||
        typeof item.serving !== 'string' || !item.serving.trim() || item.serving.length > 140 ||
        !MEAL_MACROS.every(key => typeof item[key] === 'number' && Number.isFinite(item[key]) && item[key] >= 0 && item[key] <= maximums[key]) || item.calories <= 0) continue;
    const key = `${item.name.trim().toLowerCase()}|${item.serving.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const over = Math.max(0, item.calories - budget.calories) / Math.max(100, budget.calories);
    const proteinGap = Math.max(0, budget.protein - item.protein) / Math.max(10, budget.protein);
    const splitGap = Math.abs(item.carbs - budget.carbs) / Math.max(15, budget.carbs) * (workout === 'run' ? 0.8 : 0.4)
      + Math.max(0, item.fat - budget.fat) / Math.max(10, budget.fat) * 0.4;
    const score = over * 3 + proteinGap * (workout === 'strength' ? 2 : 1.5) + splitGap
      + Math.abs(item.calories - budget.calories) / Math.max(100, budget.calories) * 0.25;
    ranked.push({...item, source, score});
  }
  return ranked.sort((a, b) => a.score - b.score).slice(0, 3);
}
