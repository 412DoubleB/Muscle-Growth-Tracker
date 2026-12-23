import {MEAL_MACROS, restaurantOrder, safeNutritionSource} from './restaurant-meals.mjs?v=8.2.0';

export const restaurantNutrients = [...MEAL_MACROS, 'fiber', 'sodium'];
const maximums = {calories: 5000, protein: 500, carbs: 1000, fat: 500, fiber: 200, sodium: 18000};
const categories = [
  'Appetizers', 'Entrées', 'Bowls', 'Sandwiches & wraps', 'Burgers', 'Salads', 'Steaks & seafood',
  'Breakfast', 'Sides', 'Toppings & add-ons', 'Sauces & dressings', 'Beverages', 'Desserts',
];
const roles = new Set(['main', 'protein', 'side', 'drink', 'sauce']);
const evidence = new Set(['verified', 'published', 'estimate', 'unavailable']);
const text = (value, max = 110) => typeof value === 'string' ? value.replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, max) : '';
const key = value => text(value).toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ');
const tags = value => Array.isArray(value) ? [...new Set(value.map(item => key(item)).filter(Boolean))].slice(0, 25) : [];

function categoryFor(item) {
  if (categories.includes(item.category)) return item.category;
  const name = item.name.toLowerCase();
  if (item.role === 'drink') return 'Beverages';
  if (item.role === 'sauce') return 'Sauces & dressings';
  if (item.role === 'side') return 'Sides';
  if (/\bbowl\b/.test(name)) return 'Bowls';
  if (/\bsalad\b/.test(name)) return 'Salads';
  if (/\bburger\b/.test(name)) return 'Burgers';
  if (/sandwich|flatbread|\bwrap\b/.test(name)) return 'Sandwiches & wraps';
  return 'Entrées';
}

function nutrientValues(row) {
  return Object.fromEntries(restaurantNutrients.map(name => {
    const value = row?.[name];
    return [name, Number.isFinite(value) && value >= 0 && value <= maximums[name] ? value : null];
  }));
}

function normalizeServing(row, source) {
  const name = text(row?.name, 140), serving = text(row?.serving, 200);
  const link = safeNutritionSource(row?.source) || source;
  if (!name || !serving || !link) return null;
  const assumption = text(row.assumption, 240);
  const kind = evidence.has(row.evidence) ? row.evidence : 'published';
  const prices = row.price;
  const price = Number.isFinite(prices?.amount) && prices.amount >= 0 && prices.amount <= 500 && /^[A-Z]{3}$/.test(prices.currency) ?
    {amount: prices.amount, currency: prices.currency} : null;
  return {name, serving, source: link, evidence: kind, assumption, price, ...nutrientValues(kind === 'unavailable' || kind === 'estimate' && !assumption ? null : row),
    allergens: tags(row.allergens), allergyInfo: row.allergyInfo === true, ingredients: tags(row.ingredients), diets: tags(row.diets)};
}

export function restaurantCatalog(payload) {
  const menu = payload?.menu;
  const input = Array.isArray(menu?.items) ? menu.items : Array.isArray(payload?.items) ? payload.items : [];
  const seen = new Set();
  const items = input.slice(0, 72).flatMap((raw, i) => {
    const serving = normalizeServing(raw);
    if (!serving) return [];
    const group = key(raw.group) || key(serving.name);
    const signature = JSON.stringify([group, serving.name, serving.serving]);
    if (seen.has(signature)) return [];
    seen.add(signature);
    const role = roles.has(raw.role) ? raw.role : 'main';
    const options = Array.isArray(raw.options) ? raw.options : [];
    const groups = options.slice(0, 12).flatMap((group, groupIndex) => {
      const name = text(group?.name), source = safeNutritionSource(group?.source);
      if (!name || !source || !Array.isArray(group.choices)) return [];
      const choices = group.choices.slice(0, 15).flatMap((rawChoice, choiceIndex) => {
        const choice = normalizeServing(rawChoice, source);
        return choice ? [{...choice, id: String(choiceIndex)}] : [];
      });
      if (!choices.length) return [];
      const id = String(groupIndex);
      const required = group.required === true;
      const defaultIndex = Number.isSafeInteger(group.defaultIndex) ? group.defaultIndex : -1;
      const defaultChoice = choices.find(choice => choice.id === String(defaultIndex)) || null;
      return [{id, name, source, required, defaultChoice: defaultChoice?.id ?? null, choices}];
    });
    return [{...serving, id: String(i), identity: group || String(i), role, category: categoryFor({...raw, ...serving, role}),
      groups, asBuilt: raw.asBuilt === true && groups.length > 0}];
  });
  const groups = categories.map(category => ({category, items:items.filter(item => item.category === category)})).filter(group => group.items.length);
  return {items, groups, coverage: menu?.coverage === 'complete' ? 'complete' : 'partial',
    market: text(menu?.market), updatedAt: Number.isFinite(menu?.updatedAt) ? menu.updatedAt : null};
}

function addNutrients(items) {
  return Object.fromEntries(restaurantNutrients.map(name => [
    name, items.every(item => Number.isFinite(item[name])) ? Math.round(items.reduce((sum, item) => sum + item[name], 0) * 10) / 10 : null,
  ]));
}

export function restaurantBuild(main, selections = {}, extras = []) {
  if (!main) return null;
  const included = [main], changes = [];
  let incomplete = false;
  for (const group of main.groups || []) {
    const chosenId = selections[group.id] ?? group.defaultChoice ?? '';
    const choice = group.choices.find(item => item.id === chosenId);
    if (!choice) {
      if (group.required || chosenId && chosenId !== 'none' || !main.asBuilt && group.defaultChoice) incomplete = true;
      if (main.asBuilt && !group.required && group.defaultChoice) changes.push('Skip '+group.name.toLowerCase());
      continue;
    }
    if (!main.asBuilt) {
      if (chosenId !== group.defaultChoice) incomplete = true;
    } else {
      included.push(choice);
    }
    if (chosenId !== group.defaultChoice) changes.push(group.name + ' · ' + choice.name);
  }
  const items = [...included, ...extras];
  const totals = addNutrients(items);
  return {main, items, totals, changes, selections, extras, complete: !incomplete && MEAL_MACROS.every(name => totals[name] !== null),
    estimated: items.some(item => item.evidence === 'estimate')};
}

function avoidsRestrictions(order, prefs) {
  const allergens = tags(prefs?.allergens);
  const excluded = tags(text(prefs?.exclude, 500).split(/[,;\n]/));
  const diet = key(prefs?.diet);
  return order.items.every(item => {
    if (allergens.length && (!item.allergyInfo || allergens.some(value => item.allergens.includes(value)))) return false;
    if (excluded.length && (!item.ingredients.length || excluded.some(value => item.ingredients.some(ingredient => ingredient.includes(value))))) return false;
    if (diet === 'vegan') return item.diets.includes('vegan');
    if (diet === 'vegetarian') return item.diets.some(label=>label==='vegan'||label==='vegetarian');
    return true;
  });
}

export function scoreRestaurantBuild(order, context) {
  const remaining = Object.fromEntries(MEAL_MACROS.map(name => [
    name, Number.isFinite(order.totals[name]) ? Math.round((context.remaining[name] - order.totals[name]) * 10) / 10 : null,
  ]));
  if (!order.complete) return {...order, remaining, score:null, labels:[], rationale:['Some serving or nutrition values are unavailable.']};
  if (!avoidsRestrictions(order, context.preferences)) return {...order, remaining, score:null, labels:[],
    rationale:['Menu evidence does not confirm a match for the selected dietary restrictions or exclusions.']};
  const {budget} = context;
  const {compatibility} = restaurantOrder([order.totals], budget, context.workout, context.focus);
  const timing = context.timing;
  const load = context.trainingLoad === 'hard' || context.durationMinutes >= 60;
  const within = MEAL_MACROS.every(name => remaining[name] >= 0);
  const proteinFit = budget.protein >= 15 && order.totals.protein >= budget.protein * .75;
  const carbFit = budget.carbs >= 20 && order.totals.carbs >= budget.carbs * (load ? .75 : .5);
  const seen = (context.recentOrders || []).filter(name => key(name).includes(key(order.main.name))).length;
  const diet = key(context.preferences?.diet);
  const preferenceBoost = diet==='high protein'&&proteinFit?3:
    diet==='lower carb'&&order.totals.carbs<=budget.carbs*.75?3:
    diet==='mediterranean'&&order.main.diets.includes('mediterranean')?3:0;
  const adjustment = preferenceBoost + (timing === 'post' && proteinFit ? 4 : 0) + (timing === 'pre' && carbFit ? 4 : 0) - Math.min(6, seen * 2);
  const score = Math.min(100, Math.max(0, compatibility + adjustment));
  const labels = [
    ...(order.totals.protein >= 25 ? ['High Protein'] : []),
    ...(within && score >= 80 ? ['Fits Remaining Macros'] : []),
    ...(within && timing === 'post' && score >= 75 && proteinFit ? ['Post-Workout Fit'] : []),
    ...(within && timing === 'pre' && score >= 75 && carbFit ? ['Pre-Workout Fit'] : []),
    ...(within && context.focus === 'muscle' && score >= 80 && proteinFit ? ['Muscle-Growth Fit'] : []),
    ...(within && context.focus === 'fat-loss' && score >= 80 && proteinFit && order.totals.calories <= budget.calories ? ['Fat-Loss Fit'] : []),
  ];
  const rationale = [
    `${order.totals.protein} g protein and ${order.totals.carbs} g carbs toward this meal’s targets`,
    within ? `${remaining.calories} calories left for the day` : 'One or more nutrients exceed today’s remaining targets',
  ];
  if (seen) rationale.push('Recent repeats slightly lower this score');
  if (order.estimated) rationale.push('Score uses estimated nutrition');
  if (order.main.asBuilt) for (const group of order.main.groups) {
    const selected = order.selections[group.id] ?? group.defaultChoice;
    if (selected === group.defaultChoice || group.required && group.defaultChoice===null) continue;
    const original = group.choices.find(choice=>choice.id===group.defaultChoice);
    const chosen = group.choices.find(choice=>choice.id===selected);
    const difference = nutrient => {
      const before=original ? original[nutrient] : 0, after=chosen ? chosen[nutrient] : 0;
      return Number.isFinite(before)&&Number.isFinite(after)?Math.round((after-before)*10)/10:null;
    };
    const label = chosen?.name || 'Skipping '+group.name.toLowerCase();
    const protein=difference('protein'),calories=difference('calories'),sodium=difference('sodium');
    if (protein>=5) rationale.push(label+' adds '+protein+' g protein');
    else if (calories<=-20) rationale.push(label+' frees '+Math.abs(calories)+' kcal');
    else if (sodium<=-100) rationale.push(label+' uses '+Math.abs(sodium)+' mg less sodium than the default');
  }
  return {...order, remaining, score, labels, rationale};
}

export function recommendRestaurantCatalog(catalog, context) {
  const extras = catalog.items.filter(item => ['side','protein','drink'].includes(item.role));
  const options = [], seen = new Set();
  const add = order => {
    const signature = JSON.stringify(order.items.map(item=>[item.identity||item.name,item.serving]).sort());
    if (!seen.has(signature)) { seen.add(signature); options.push(order); }
  };
  for (const item of catalog.items.filter(item => ['main','protein'].includes(item.role))) {
    let variations = [scoreRestaurantBuild(restaurantBuild(item), context)];
    if (item.asBuilt) for (const group of item.groups) {
      const choices = [...group.choices.map(choice => choice.id), ...(!group.required ? ['none'] : [])];
      if (!choices.length) continue;
      variations = variations.flatMap(variation=>choices.map(choice=>
        scoreRestaurantBuild(restaurantBuild(item, {...variation.selections,[group.id]:choice}), context)))
        .sort((a,b)=>(b.score??-1)-(a.score??-1)).slice(0,5);
    }
    const allowedExtras = extras.filter(extra=>extra.identity!==item.identity&&!extra.asBuilt);
    for (const variation of variations) {
      add(variation);
      const partials=allowedExtras.map(extra=>scoreRestaurantBuild(restaurantBuild(item,variation.selections,[extra]),context));
      partials.forEach(add);
      for (const partial of partials.sort((a,b)=>(b.score??-1)-(a.score??-1)).slice(0,3)) {
        const prior=partial.extras[0];
        for (const extra of allowedExtras) {
          if (extra.identity===prior.identity || extra.role==='drink'&&prior.role==='drink') continue;
          add(scoreRestaurantBuild(restaurantBuild(item,variation.selections,[prior,extra]),context));
        }
      }
    }
  }
  return options.filter(option => option.score !== null).sort((a,b) => b.score - a.score).slice(0, 6);
}
