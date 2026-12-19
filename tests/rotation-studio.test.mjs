import test from "node:test";
import assert from "node:assert/strict";
import {rotationRequest} from "../custom_components/tiny_liveboard/frontend/rotation-studio.js";
import {createRotationDraft} from "../custom_components/tiny_liveboard/frontend/rotation-editor.js";
test("separate revisioned save",()=>{
 const draft=createRotationDraft({enabled:true,entries:[{boardId:"a",seconds:5},{boardId:"b",seconds:10}]},["a","b"]);
 assert.deepEqual(rotationRequest("device",draft,4),{type:"tiny_liveboard/set_device_rotation",device:"device",plan:draft.snapshot(),expected_revision:4});
});
test("invalid draft rejected",()=>{
 const draft=createRotationDraft({enabled:true,entries:[]},["a"]);
 assert.throws(()=>rotationRequest("device",draft,4));
});
