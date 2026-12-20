import test from "node:test";
import assert from "node:assert/strict";
import {articlePhoto,quickAction} from "../custom_components/tiny_liveboard/frontend/morning-cards.js";

test("photos follow the article reader's HTTPS policy",()=>{
  for(const src of [null,"","/local/a","javascript:void(0)","http://example.org/a","https://user:pw@example.org/a","data:image/png;base64,abc"]){
    assert.equal(articlePhoto(src),"");
  }
  assert.equal(articlePhoto("https://example.org/a b"),"https://example.org/a%20b");
});
const hass={states:{"light.a":{state:"on"},"button.b":{state:"ok"},"cover.c":{state:"open"}},
  services:{light:{toggle:{}},button:{press:{}},cover:{toggle:{}}},callService(){}};
const lamp={entity:"light.a",kind:"toggle"};
test("only existing toggle and press actions can run",()=>{
  assert.deepEqual(quickAction(lamp,hass,false),["light","toggle",{entity_id:"light.a"}]);
  assert.deepEqual(quickAction({entity:"button.b",kind:"button"},hass,false),["button","press",{entity_id:"button.b"}]);
  for(const card of [{...lamp,entity:"cover.c"},{...lamp,kind:"button"},{...lamp,hidden:true},{...lamp,removed:true}]){
    assert.equal(quickAction(card,hass,false),null);
  }
});
test("no preview, unavailable or missing service can act",()=>{
  for(const preview of [true,undefined,null])assert.equal(quickAction(lamp,hass,preview),null);
  for(const change of [{services:{}},{states:{}},{states:{"light.a":{state:"unavailable"}}},{callService:null}]){
    assert.equal(quickAction(lamp,{...hass,...change},false),null);
  }
});
