import test from 'node:test';
import assert from 'node:assert/strict';
import {planGroupSwitch, createGroupDraft, groupSwitchResults} from '../custom_components/tiny_liveboard/frontend/control-groups.js';
const ready = {device:'a', online:true, locked:false, allowedBoardIds:['b'], profile:'old'};
test('deduplicates and preserves expected profile', () => {
  assert.deepEqual(planGroupSwitch(['a','a'],'b',[ready]), {targets:[{device:'a',board:'b',expected_profile:'old'}],blocked:[]});
});
test('blocks unknown, offline, locked and unauthorized devices', () => {
  const rows=[{...ready,device:'off',online:false},{...ready,device:'lock',locked:true},{...ready,device:'denied',allowedBoardIds:[]}];
  assert.deepEqual(planGroupSwitch(['missing','off','lock','denied'],'b',rows).blocked.map(x=>x.reason), ['unknown_device','offline','locked_or_unknown','board_not_allowed']);
});
test('fails closed on missing lock, profile and duplicate records', () => {
  const rows=[{...ready,locked:undefined},{...ready,device:'p',profile:undefined},{...ready,device:'d'},{...ready,device:'d'}];
  assert.deepEqual(planGroupSwitch(['a','p','d'],'b',rows).blocked.map(x=>x.reason), ['locked_or_unknown','unknown_profile','unknown_device']);
});

test('group draft validates and isolates edits', () => {
  const draft = createGroupDraft([], ['a','b']);
  assert.equal(draft.save({id:'g',name:' Room ',members:['a']}).ok,true);
  assert.deepEqual(draft.save({id:'h',name:'room',members:['b']}).errors,['duplicate_name']);
  assert.deepEqual(draft.save({id:'h',name:'Other',members:['a','a','z']}).errors,['duplicate_member','unknown_member']);
  assert.deepEqual(draft.save({id:'h',name:'',members:[]}).errors,['empty_name','empty_members']);
  draft.snapshot()[0].members.push('b');
  assert.deepEqual(draft.snapshot()[0].members,['a']);
  draft.remove('g');
  assert.deepEqual(draft.snapshot(),[]);
});
test('group results distinguish requested, applied and timeout', () => {
  const plan={blocked:[{device:'d',reason:'offline'}],targets:['a','b','c','e'].map(device=>({device}))};
  const receipts=[{device:'a',status:'requested',request_id:'1'},{device:'b',status:'applied',request_id:'2'},{device:'c',status:'timeout',request_id:'3'}];
  assert.deepEqual(groupSwitchResults(plan,receipts).map(r=>r.status),['blocked','requested','applied','timeout','pending']);
});
