import test from 'node:test';
import assert from 'node:assert/strict';
import {rotationEntries,rotationSelection} from '../custom_components/tiny_liveboard/frontend/rotation.js';
const model={boards:new Map([['a',{name:'Day',id:'a'}],['b',{name:'Night',id:'b'}]])};
const entries=[{boardId:'a',seconds:5},{boardId:'b',seconds:10}];
const fallback={profile:'Day',boardId:'a',source:'screen'};
const pick=(elapsedMs,opts={})=>rotationSelection(model,entries,fallback,{enabled:true,elapsedMs,...opts});
test('variable durations, exact boundaries and wrap',()=>{
 for(const [ms,id,next] of [[0,'a',5000],[4999,'a',1],[5000,'b',10000],[14999,'b',1],[15000,'a',5000],[30001,'a',4999]]){
  const r=pick(ms);assert.equal(r.selection.boardId,id);assert.equal(r.nextInMs,next);
 }
});
test('invalid and inaccessible entries are filtered',()=>{
 assert.deepEqual(rotationEntries(model,[null,{boardId:'missing',seconds:10},{boardId:'a',seconds:4},{boardId:'a',seconds:'5'},...entries]),rotationEntries(model,entries));
});
test('disabled, studio, locked and invalid clock preserve fallback',()=>{
 for(const opts of [{enabled:false},{studio:true},{locked:true},{elapsedMs:-1},{elapsedMs:Infinity}])assert.deepEqual(pick(0,opts),{selection:fallback,nextInMs:null});
});
test('explicit and scheduled selections have priority',()=>{
 for(const source of ['override','profile','board','schedule','event','remote']){
  const selection={...fallback,source};assert.equal(rotationSelection(model,entries,selection,{enabled:true}).selection,selection);
 }
});
test('single distinct accessible board does not rotate',()=>{
 assert.equal(rotationSelection(model,[entries[0],entries[0]],fallback,{enabled:true}).selection,fallback);
});
test('revoked access immediately falls back',()=>{
 const restricted={boards:new Map([['a',model.boards.get('a')]])};
 assert.equal(rotationSelection(restricted,entries,fallback,{enabled:true,elapsedMs:5000}).selection,fallback);
});
