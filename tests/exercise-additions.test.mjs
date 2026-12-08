import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as C from '../core.mjs';
import {resolveLoadSetup} from '../equipment-loads.mjs';
import {automaticPairingCompatible} from '../supersets.mjs';
const ids=['high-to-low-cable-wood-chop','cross-body-cable-triceps-extension','chest-supported-ez-bar-row'];
test('all three movements have distinct identities, muscle groups and searchable aliases',()=>{
 assert.deepEqual(ids.map(id=>C.exerciseFor(id)?.group),['Core','Triceps','Back']);
 for(const [alias,id]of [['High-to-Low Cable Woodchop',ids[0]],['Cross body cable extension',ids[1]],['Chest supported EZ bar row',ids[2]]])assert.equal(C.exerciseFor(alias)?.id,id);
 assert.equal(new Set(C.CATALOG.map(e=>e.id)).size,C.CATALOG.length);
});
test('existing 242 exercise records are byte-equivalent after the additive catalog change',()=>{
 // Baseline: 439ebf7d43965759e1ab4fb89e72c06c362de10f, before these additions.
 const previous=C.CATALOG.filter(e=>!ids.includes(e.id));assert.equal(previous.length,242);assert.equal(createHash('sha256').update(JSON.stringify(previous)).digest('hex'),'3a5084c35d072d009204d33acdbd73ff304a1fd3282fd3dc1fbbb7477b83c790');
});
test('cable exercises require an actual cable station plus handle, not the attachment alone',()=>{
 for(const id of ids.slice(0,2)){const e=C.exerciseFor(id);assert.equal(C.supports(e,{inventory:['D-Handles']}),false);assert.equal(C.supports(e,{inventory:['Single Cable Column']}),false);for(const station of ['Cable Station','Single Cable Column','Dual Cable / Functional Trainer'])assert.equal(C.supports(e,{inventory:[station,'D-Handles']}),true)}
});
test('the EZ-bar row requires all three components and preserves paired-plate loading',()=>{
 const e=C.exerciseFor(ids[2]),inventory=['EZ Bar','Olympic Plates','Adjustable Bench'];assert.equal(C.supports(e,{inventory}),true);for(const missing of inventory)assert.equal(C.supports(e,{inventory:inventory.filter(x=>x!==missing)}),false);
 const state=C.defaultState(),row=C.makeExercise(e),setup=resolveLoadSetup(state,row,{inventory},e);assert.equal(setup.kind,'plates');assert.equal(setup.sides,2);assert.deepEqual(setup.plates,[10,25,35,45]);assert.equal(row.loadMode,'total');
});
test('each exercise supplies its own complete guide without borrowing an unapproved photo',()=>{
 for(const id of ids){const e=C.exerciseFor(id),g=C.guideFor(e);assert.equal(e.independentGuide,true);assert.equal(e.mediaNeedsVariantReview,true);for(const key of ['setup','cues','mistakes'])assert.ok(g[key].length>=2);assert.deepEqual(g.setup,e.setup)}
});
test('gym-specific eligibility and muscle-overlap pairing use the new definitions',()=>{
 const state=C.defaultState();const gym={id:'test',inventory:['Cable Station','D-Handles']};const eligible=C.eligibleExercisesForGym(state,gym).map(e=>e.id);assert.ok(eligible.includes(ids[0]));assert.ok(eligible.includes(ids[1]));assert.equal(eligible.includes(ids[2]),false);
 assert.equal(automaticPairingCompatible(C.exerciseFor(ids[2]),C.exerciseFor('Dumbbell Curl')),false);assert.equal(automaticPairingCompatible(C.exerciseFor(ids[1]),C.exerciseFor('Cable Pressdown')),false);
 state.avoided.push(ids[0]);assert.equal(C.eligibleExercisesForGym(state,gym).some(e=>e.id===ids[0]),false);
});
test('recommendations use each new exercise identity without modifying current or past set entries',()=>{
 const state=C.defaultState();const e=C.makeExercise(C.exerciseFor(ids[1]),{count:1,range:'10-15'}),past=C.clone(e);Object.assign(past.sets[0],{w:40,r:15,rir:2,done:true});state.logs['2026-12-01']={id:'2026-12-01',date:'2026-12-01',gymId:'crunch',exercises:[past]};const before=C.clone(state);const r=C.progression(state,e,'2026-12-08',state.gyms[0]);assert.equal(r.weight,45);assert.deepEqual(state,before);assert.equal(e.sets[0].w,'');
});
