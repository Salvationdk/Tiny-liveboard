import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location = {search: ''};
const {cardsInView} = await import('../custom_components/tiny_liveboard/frontend/widgets.js');
test('Lovelace card collection preserves section order and input',()=>{
 const view={cards:[{type:'tile',entity:'light.a'}],sections:[{cards:[{type:'entities',entities:['light.b']}]}]};
 const before=JSON.stringify(view);
 assert.deepEqual(cardsInView(view),[view.cards[0],view.sections[0].cards[0]]);
 assert.equal(JSON.stringify(view),before);
});
test('Malformed Lovelace views do not break card collection',()=>{
 assert.deepEqual(cardsInView(null),[]);
 assert.deepEqual(cardsInView({cards:{},sections:[null,{cards:42},{cards:[null,{type:''},{type:' '},{type:'tile'}]}]}),[{type:'tile'}]);
});
const {cardEntries,cardReference,resolveCardReference,buildCard} = await import('../custom_components/tiny_liveboard/frontend/widgets.js');
test('Live reference reads updated original without modifying saved reference', async()=>{
 const view={path:'home',title:'Home',sections:[{cards:[null,{type:'tile',entity:'light.a',color:'red'}]}]};
 const ref=cardReference('dashboard-home',view,0,cardEntries(view)[0]);
 assert.equal(ref.index,1); assert.equal(ref.section,0);
 const before=JSON.stringify(ref); const hass={callWS:async msg=>{assert.deepEqual(msg,{type:'lovelace/config',url_path:'dashboard-home'});return {views:[view]}}};
 assert.equal((await resolveCardReference(hass,ref)).color,'red'); view.sections[0].cards[1].color='blue';
 const resolved=await resolveCardReference(hass,ref); assert.equal(resolved.color,'blue'); resolved.color='green';
 assert.equal(view.sections[0].cards[1].color,'blue'); assert.equal(JSON.stringify(ref),before);
 globalThis.window={loadCardHelpers:async()=>({createCardElement:config=>({config,localName:'hui-tile-card'})})};
 assert.equal((await buildCard(hass,ref)).config.color,'blue');
});
test('Live reference fails closed for ambiguous, missing and inaccessible cards', async()=>{
 const view={title:'Home',cards:[{type:'tile',entity:'light.a'}]}; const ref=cardReference('',view,0,cardEntries(view)[0]);
 const hass={callWS:async msg=>{assert.deepEqual(msg,{type:'lovelace/config'});return {views:[view]}}};
 view.cards.push({...view.cards[0]}); await assert.rejects(resolveCardReference(hass,ref));
 view.cards=[{type:'tile',entity:'light.b'}]; await assert.rejects(resolveCardReference(hass,ref));
 await assert.rejects(resolveCardReference({callWS:async()=>{throw Error('denied')}},ref),/denied/);
});
