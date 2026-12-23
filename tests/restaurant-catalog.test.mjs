import assert from 'node:assert/strict';
import test from 'node:test';
import {defaultState, mergeStates, validateState} from '../core.mjs';
import {dayMacros} from '../nutrition.mjs';
import {restaurantMealSnapshot} from '../restaurant-meals.mjs';
import {restaurantBuild, restaurantCatalog, recommendRestaurantCatalog, scoreRestaurantBuild} from '../restaurant-catalog.mjs';

const source='https://menu.example/restaurant';
const item=(name,role,values,other={})=>({
 name,role,serving:'1 portion',source,evidence:'published',...Object.fromEntries(
  ['calories','protein','carbs','fat','fiber','sodium'].map((name,i)=>[name,values[i]])),...other,
});
const options=[
 {name:'Protein',source,required:true,defaultIndex:0,choices:[
  item('Grilled chicken','protein',[180,32,0,7,0,310]),
  item('Double grilled chicken','protein',[360,64,0,14,0,620]),
 ]},
 {name:'Grain',source,required:true,defaultIndex:0,choices:[
  item('Rice','side',[210,4,40,4,1,350]),
  item('Beans','side',[130,8,22,1.5,7,210]),
 ]},
];
const bowl=item('Build your bowl','main',[40,3,8,0,2,100],{category:'Bowls',asBuilt:true,options});
const side=item('Garden beans','side',[80,5,14,0,5,220],{category:'Sides'});
const catalog=()=>restaurantCatalog({menu:{coverage:'partial',items:[bowl,side]}});
const context={budget:{calories:530,protein:68,carbs:40,fat:16},remaining:{calories:650,protein:80,carbs:51,fat:22},
 workout:'strength',focus:'muscle',timing:'post',preferences:{diet:'Any',allergens:[]},recentOrders:[]};

test('buildable menus list only applicable groups and sum the available servings',()=>{
 const menu=catalog();
 assert.deepEqual(menu.groups.map(group=>group.category),['Bowls','Sides']);
 assert.equal(menu.coverage,'partial');
 const order=restaurantBuild(menu.items[0],{'0':'1','1':'1'},[menu.items[1]]);
 assert.deepEqual(order.totals,{calories:610,protein:80,carbs:44,fat:15.5,fiber:14,sodium:1150});
 assert.equal(order.complete,true);
 assert.deepEqual(order.changes,['Protein · Double grilled chicken','Grain · Beans']);
 const result=scoreRestaurantBuild(order,context);
 assert.equal(result.remaining.calories,40);
 assert.ok(result.score>=0&&result.score<=100);
});

test('ranking can choose two documented substitutions and cares about the training target',()=>{
 const menu=catalog(),[best]=recommendRestaurantCatalog(menu,context);
 assert.equal(best.main.name,bowl.name);
 assert.ok(best.totals.protein>=68);
 assert.ok(best.labels.includes('High Protein'));
 assert.ok(best.score>scoreRestaurantBuild(restaurantBuild(menu.items[0]),context).score);
});

test('unknown nutrients stay null and unknown allergen status prevents recommendations',()=>{
 const original=item('Open menu dish','main',[300,null,35,9,null,null],{evidence:'unavailable'});
 const menu=restaurantCatalog({items:[original,bowl]});
 const result=scoreRestaurantBuild(restaurantBuild(menu.items[0]),context);
 assert.equal(result.totals.protein,null);
 assert.equal(result.score,null);
 assert.equal(recommendRestaurantCatalog(menu,{...context,preferences:{allergens:['milk']}}).length,0);
});

test('an already assembled item does not add option nutrition on top of its published total',()=>{
 const menu=restaurantCatalog({items:[{...bowl,asBuilt:false}]});
 const normal=restaurantBuild(menu.items[0]);
 const changed=restaurantBuild(menu.items[0],{'0':'1'});
 assert.equal(normal.totals.calories,40);
 assert.equal(changed.complete,false);
});

test('complete menu build logs through the current diary and saved orders sync as independent records',()=>{
 const order=restaurantBuild(catalog().items[0],{'0':'1','1':'1'});
 const snapshot=restaurantMealSnapshot({...order,fiber:order.totals.fiber},'Example Grill');
 const user=defaultState(),date='2026-12-23';
 user.meals[date]={items:[{id:'order',recipeSnapshot:snapshot,servings:1,eaten:true}]};
 assert.deepEqual(dayMacros(user,date,true),{calories:530,protein:75,carbs:30,fat:15.5});
 const synced=structuredClone(user);
 synced.restaurantOrders=[{id:'usual',kind:'usual',restaurant:'Example Grill',items:snapshot.restaurantOrder.items}];
 const merged=mergeStates(user,synced).state;
 assert.equal(merged.restaurantOrders[0].id,'usual');
 assert.doesNotThrow(()=>validateState(merged));
});

test('a High protein preference guides scoring without requiring a restaurant diet label',()=>{
 const menu=catalog(),order=restaurantBuild(menu.items[0],{'0':'1','1':'1'});
 const regular=scoreRestaurantBuild(order,context);
 const highProtein=scoreRestaurantBuild(order,{...context,preferences:{diet:'High protein'}});
 assert.equal(highProtein.score,Math.min(100,regular.score+3));
 assert.equal(scoreRestaurantBuild(order,{...context,preferences:{diet:'Vegan'}}).score,null);
});

test('each customization explanation uses only that option’s own nutrient change',()=>{
 const menu=catalog();
 const result=scoreRestaurantBuild(restaurantBuild(menu.items[0],{'0':'1','1':'1'}),context);
 assert.ok(result.rationale.includes('Double grilled chicken adds 32 g protein'));
 assert.ok(result.rationale.includes('Beans frees 80 kcal'));
 assert.equal(result.rationale.some(line=>line.startsWith('Beans adds')),false);
});
