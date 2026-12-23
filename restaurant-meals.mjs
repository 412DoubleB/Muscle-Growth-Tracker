export const MEAL_MACROS = ['calories', 'protein', 'carbs', 'fat'];
const maximums = {calories: 5000, protein: 500, carbs: 1000, fat: 500};
const menuRoles = new Set(['main', 'protein', 'side', 'drink', 'sauce']);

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

export function sourcedMenuItems(items) {
  const menu = [];
  const seen = new Set();
  for (const item of Array.isArray(items) ? items.slice(0, 14) : []) {
    const source = safeNutritionSource(item?.source);
    if (!source || typeof item.name !== 'string' || !item.name.trim() || item.name.length > 140 ||
        typeof item.serving !== 'string' || !item.serving.trim() || item.serving.length > 140 ||
        !MEAL_MACROS.every(key => typeof item[key] === 'number' && Number.isFinite(item[key]) && item[key] >= 0 && item[key] <= maximums[key]) || item.calories <= 0) continue;
    const name = item.name.trim();
    const serving = item.serving.trim();
    const identity = name.toLowerCase().normalize('NFKC').replace(/[®™]/g, '').replace(/\s+/g, ' ');
    const key = `${identity}|${serving.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    // Older service responses only contain individual meals and have no roles.
    if (item.role !== undefined && !menuRoles.has(item.role)) continue;
    const group = typeof item.group === 'string' && item.group.trim() ? item.group.trim().toLowerCase() : identity;
    const fiber = Number.isFinite(item.fiber) && item.fiber >= 0 && item.fiber <= item.carbs ? item.fiber : null;
    const evidence = ['verified', 'estimate'].includes(item.evidence) ? item.evidence : 'published';
    menu.push({...item, name, serving, source, identity: group, role: item.role || 'main', fiber, evidence});
  }
  return menu;
}

function orderPenalty(totals, budget, workout, goal) {
  const penalty = (key, floor, under, over) => {
    const difference = totals[key] - budget[key];
    return Math.abs(difference) / Math.max(floor, budget[key]) * (difference < 0 ? under : over);
  };
  return penalty('calories', 200, 1.5, goal === 'fat-loss' ? 4.7 : 3.8)
    + penalty('protein', 20, workout === 'strength' || goal === 'muscle' || goal === 'recomposition' ? 2.9 : 1.9, 0.45)
    + penalty('carbs', 20, workout === 'run' ? 2.4 : 0.9, 1.0)
    + penalty('fat', 12, 0.55, 1.5);
}

export function restaurantOrder(items, budget, workout, goal) {
  const totals = Object.fromEntries(MEAL_MACROS.map(key => [key,
    Math.round(items.reduce((sum, item) => sum + item[key], 0) * 10) / 10,
  ]));
  const fiber = items.every(item => Number.isFinite(item.fiber))
    ? Math.round(items.reduce((sum, item) => sum + item.fiber, 0) * 10) / 10 : null;
  const penalty = orderPenalty(totals, budget, workout, goal);
  return {items, totals, fiber, compatibility: Math.round(100 * Math.exp(-penalty / 3)),
    score: penalty + 0.025 * (items.length - 1)};
}

export function rankRestaurantMeals(items, budget, workout, goal) {
  const menu = sourcedMenuItems(items);
  const mains = menu.filter(item => item.role === 'main' || item.role === 'protein');
  const extras = menu.filter(item => item.role === 'side' || item.role === 'protein');
  const drinks = menu.filter(item => item.role === 'drink');
  const orders = [];
  const seen = new Set();

  function addOrder(items) {
    const identities = items.map(item => item.identity);
    if (new Set(identities).size !== items.length) return;
    const key = JSON.stringify(items.map(item => [item.identity, item.serving]).sort());
    if (seen.has(key)) return;
    seen.add(key);
    orders.push(restaurantOrder(items, budget, workout, goal));
  }

  function finishOrder(items) {
    addOrder(items);
    for (const drink of drinks) addOrder([...items, drink]);
  }

  for (const main of mains) {
    finishOrder([main]);
    const sides = extras.filter(item => item.identity !== main.identity && (main.role !== 'protein' || item.role !== 'protein'));
    for (const [index, side] of sides.entries()) {
      finishOrder([main, side]);
      for (const next of sides.slice(index + 1)) {
        if (side.role !== 'protein' || next.role !== 'protein') finishOrder([main, side, next]);
      }
    }
  }

  return orders.sort((a, b) => a.score - b.score).slice(0, 3);
}

export function restaurantMealSnapshot(order, restaurant) {
  const itemNames = order.items.map(item => item.name).join(' + ');
  return {
    name: restaurant + ' · ' + itemNames, servings: 1, manualMacros: true, ingredients: [], steps: [],
    ...order.totals, fiber: order.fiber,
    restaurantOrder: {
      restaurant, items: order.items.map(({name, serving, role, source, evidence, assumption, calories, protein, carbs, fat, fiber}) =>
        ({name, serving, role, source, evidence, assumption, calories, protein, carbs, fat, fiber})),
    },
  };
}

export function restaurantMealPhoto(order) {
  const name = order.items[0]?.name.toLowerCase() || '';
  if (/nugget|chicken bite/.test(name)) return 'nuggets';
  if (/teriyaki/.test(name)) return 'teriyaki';
  if (/sandwich|club|burger/.test(name)) return 'sandwich';
  if (/bowl/.test(name) && /chicken/.test(name)) return 'bowl';
  return null;
}
