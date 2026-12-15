import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const source=readFileSync(new URL('../custom_components/tiny_liveboard/frontend/rewind.js',import.meta.url),'utf8');
const {filterArchiveEvents,archiveCoverage}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('person filter excludes legacy motion and events without video',()=>{
 const rows=[{time:1},{time:2,kind:'person'},{time:3,kind:'person'},{time:4,kind:'motion'},null];
 const covers=t=>t!==3;
 assert.deepEqual(filterArchiveEvents(rows,'person',covers).map(e=>e.time),[2]);
 assert.deepEqual(filterArchiveEvents(rows,'motion',covers).map(e=>e.time),[1,4]);
 assert.deepEqual(filterArchiveEvents(rows,'all',covers).map(e=>e.time),[1,2,4]);
});
test('archive coverage counts overlaps once, excludes gaps and clips to 24h',()=>{
 const now=100000;
 assert.equal(archiveCoverage([{modified:99900,duration:20},{modified:99910,duration:20},{modified:99950,duration:60},{modified:13590,duration:20}],now),90);
});
