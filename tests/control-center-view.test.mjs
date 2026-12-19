import test from 'node:test';
import assert from 'node:assert/strict';
import {controlCenterView} from '../custom_components/tiny_liveboard/frontend/control-center-view.js';
const doc={createElement(tag){return {tag,textContent:'',children:[],setAttribute(){},append(child){this.children.push(child)}}}};
const strings=node=>[node.textContent,...node.children.flatMap(strings)];
test('renders empty state',()=>assert.ok(strings(controlCenterView({rows:[],online:0,offline:0,total:0},doc)).includes('Ingen registrerede skærme.')));
test('renders authorized names as text and distinct assignments',()=>{
 const view=controlCenterView({online:1,offline:0,total:1,rows:[{name:'<img>',online:true,primary:true,active:{title:'A'},assigned:{title:'B'}}]},doc);
 const values=strings(view);
 assert.ok(values.includes('<img> · Primær'));assert.ok(values.includes('Aktivt LiveBoard: A'));assert.ok(values.includes('Fast tildeling: B'));
});
