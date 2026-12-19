import test from 'node:test';
import assert from 'node:assert/strict';
import {createEventIngress} from '../custom_components/tiny_liveboard/frontend/event-ingress.js';
const rule={id:'door',entityId:'binary_sensor.door',toState:'on',enabled:true};
function fixture(){const calls=[];const engine={trigger(...args){calls.push(args);return true;},clear(){calls.push('clear');}};const ingress=createEventIngress(engine);return {calls,ingress,send:(state,opts={},rules=[rule])=>ingress.ingest({'binary_sensor.door':{state}},rules,{},0,opts)};}
test('baseline and repeated states do not trigger',()=>{const f=fixture();assert.equal(f.send('off'),0);assert.equal(f.send('on'),1);assert.equal(f.send('on'),0);assert.equal(f.calls.length,1);});
test('studio transitions discarded',()=>{const f=fixture();f.send('off');assert.equal(f.send('on',{studio:true}),0);assert.equal(f.send('on'),0);assert.equal(f.calls[0],'clear');});
test('reconnect baseline and monotonic sequence',()=>{const f=fixture();f.send('off');f.send('on');f.ingress.reset();assert.equal(f.send('on'),0);f.send('off');f.send('on');assert.equal(f.calls[2][1],2);});
test('unknown and unavailable ignored',()=>{const f=fixture();f.send('unavailable');assert.equal(f.send('on'),0);f.send('unknown');assert.equal(f.send('on'),0);});
test('opt in and from state',()=>{const f=fixture();f.send('off');assert.equal(f.send('on',{},[{...rule,enabled:false}]),0);f.send('off');assert.equal(f.send('on',{},[{...rule,fromState:'idle'}]),0);});
