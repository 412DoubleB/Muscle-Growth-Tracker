import test from 'node:test';
import assert from 'node:assert/strict';
import {rankRestaurantMeals, restaurantMealBudget, restaurantOrder, restaurantMealSnapshot, restaurantMealPhoto, sourcedMenuItems} from '../restaurant-meals.mjs';

import {dayMacros} from '../nutrition.mjs';

const item = (name, role, calories, protein, carbs, fat, serving = '1 order') => ({
  name, role, serving, calories, protein, carbs, fat,
  source: `https://restaurant.example/nutrition/${name.toLowerCase().replaceAll(' ', '-')}`,
});

test('a complete lifting-day order can combine a main, protein and side with separately sourced servings', () => {
  const budget = restaurantMealBudget({calories: 2300, protein: 175, carbs: 230, fat: 80},
    {calories: 900, protein: 59, carbs: 102, fat: 28}, 2);
  const main = item('Chicken sandwich', 'main', 420, 31, 44, 13);
  const protein = item('Grilled bites', 'protein', 130, 25, 1, 3, '8 pieces');
  const side = item('Fruit cup', 'side', 140, 2, 20, 9, 'regular');
  const alternatives = [item('Creamy wrap', 'main', 740, 26, 61, 42), item('Milkshake', 'drink', 530, 13, 73, 21)];
  const [order] = rankRestaurantMeals([main, protein, side, ...alternatives], budget, 'strength');
  assert.deepEqual(order.totals, {calories: 690, protein: 58, carbs: 65, fat: 25});
  assert.deepEqual(order.items.map(({name, serving, source}) => ({name, serving, source})),
    [main, protein, side].map(({name, serving, source}) => ({name, serving, source})));
});

test('lifting and running prioritize different published macro profiles', () => {
  const target = {calories: 650, protein: 50, carbs: 65, fat: 20};
  const protein = item('Grilled platter', 'main', 650, 49, 35, 20);
  const carbs = item('Rice bowl', 'main', 650, 30, 64, 20);
  assert.equal(rankRestaurantMeals([protein, carbs], target, 'strength')[0].items[0].name, protein.name);
  assert.equal(rankRestaurantMeals([protein, carbs], target, 'run')[0].items[0].name, carbs.name);
});

test('a matching entree stays a single order and undocumented serving variations cannot be combined', () => {
  const main = item('Grain bowl', 'main', 600, 42, 58, 20);
  const sides = [item('Fries', 'side', 250, 4, 34, 11, 'small'), item('Fries', 'side', 390, 6, 49, 17, 'large')];
  const bad = {...item('Unverified side', 'side', 110, 8, 14, 2), source: 'javascript:void(0)'};
  const target = {calories: 600, protein: 42, carbs: 58, fat: 20};
  const [best] = rankRestaurantMeals([main, ...sides, bad], target, 'strength');
  assert.deepEqual(best.items.map(row => row.name), [main.name]);
  const largeTarget = {calories: 1250, protein: 52, carbs: 141, fat: 48};
  const orders = rankRestaurantMeals([main, ...sides, bad], largeTarget, 'strength');
  assert.ok(orders.every(order => order.items.filter(row => row.name === 'Fries').length <= 1));
  assert.ok(orders.every(order => !order.items.some(row => row.name === bad.name)));
  assert.deepEqual(rankRestaurantMeals(sides, target, 'rest'), []);
});

test('a client with an older menu response treats unclassified results as standalone meals', () => {
  const main = item('Chicken sandwich', 'main', 420, 31, 44, 13);
  const legacyMenu = [main, item('Wrap', 'main', 330, 28, 36, 12)].map(({role, ...value}) => value);
  const target = {calories: 750, protein: 60, carbs: 80, fat: 25};
  const orders = rankRestaurantMeals(legacyMenu, target, 'strength');
  assert.equal(orders.length, 2);
  assert.ok(orders.every(order => order.items.length === 1));
});

test('published serving groups stay exclusive and saved receipts retain sources and fiber', () => {
  const budget = {calories: 580, protein: 99, carbs: 20, fat: 11};
  const nuggets = {...item('Grilled nuggets', 'protein', 510, 98, 4, 11, '30 count'), group: 'nuggets', fiber: 1, evidence: 'verified'};
  const small = {...item('8 count nuggets', 'protein', 130, 25, 1, 3), group: 'nuggets', fiber: 0};
  const fruit = {...item('Fruit cup', 'side', 70, 1, 16, 0, 'Medium'), fiber: 2, evidence: 'verified'};
  const [top] = rankRestaurantMeals([nuggets, small, fruit], budget, 'strength');
  assert.equal(top.compatibility, 100);
  assert.equal(top.fiber, 3);
  assert.deepEqual(top.items.map(menuItem => menuItem.name), [nuggets.name, fruit.name]);
  assert.equal(restaurantMealPhoto(top), 'nuggets');
  const snapshot = restaurantMealSnapshot(top, 'Chick-fil-A');
  const day = {meals: {'2026-12-22': {items: [{servings: 1, eaten: false, recipeSnapshot: snapshot}]}}};
  assert.equal(dayMacros(day, '2026-12-22', true).calories, 0);
  day.meals['2026-12-22'].items[0].eaten = true;
  assert.deepEqual(dayMacros(day, '2026-12-22', true), budget);
  assert.equal(snapshot.restaurantOrder.items[0].source, nuggets.source);
  assert.equal(snapshot.restaurantOrder.items[0].evidence, 'verified');
});

test('a separately served sauce counts in totals and an unknown fiber value stays unknown', () => {
  const mains = [item('Grilled chicken wrap','main',400,39,30,13)];
  const sauce = {...item('Sauce packet','sauce',60,0,3,5), fiber: 0};
  const budget = {calories: 500, protein: 40, carbs: 40, fat: 20};
  const order = restaurantOrder(sourcedMenuItems([...mains, sauce]), budget, 'strength');
  assert.equal(order.totals.calories, 460);
  assert.equal(order.fiber, null);
  assert.ok(order.compatibility > 0 && order.compatibility <= 100);
});
