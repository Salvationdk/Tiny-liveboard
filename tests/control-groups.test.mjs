import test from 'node:test';
import assert from 'node:assert/strict';
import {planGroupSwitch} from '../custom_components/tiny_liveboard/frontend/control-groups.js';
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
