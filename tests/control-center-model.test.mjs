import test from 'node:test';
import assert from 'node:assert/strict';
import {controlCenterModel} from '../custom_components/tiny_liveboard/frontend/control-center-model.js';
const board={name:'A',id:'a',title:'Board A'};
const model={profiles:new Map([['A',board]]),devices:new Map([['one',board]])};
test('online active and assigned are distinct',()=>{
 const result=controlCenterModel([{device:'one',profile:'A',online:true},{device:'two',profile:'A',online:false}],model);
 assert.equal(result.online,1);assert.equal(result.offline,1);
 assert.deepEqual(result.rows[0].active,board);assert.deepEqual(result.rows[0].assigned,board);assert.equal(result.rows[1].active,null);
});
test('unknown profiles and duplicate devices do not leak',()=>{
 const result=controlCenterModel([{device:'one',profile:'private',online:true},{device:'one',profile:'A',online:true},null],model);
 assert.equal(result.total,1);assert.equal(result.rows[0].active,null);
});
test('no device list is empty',()=>assert.equal(controlCenterModel(null,model).total,0));
