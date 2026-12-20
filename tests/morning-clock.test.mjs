import test from "node:test";
import assert from "node:assert/strict";
import {solarTimes} from "../custom_components/tiny_liveboard/frontend/clocks.js";
import {buildBoardTemplate} from "../custom_components/tiny_liveboard/frontend/board-templates.js";
test("sunrise and sunset use the selected local time and ignore missing or past values",()=>{
 const now=new Date("2026-03-29T00:00:00Z");
 const solar={next_rising:"2026-03-29T04:00:00Z",next_setting:"2026-03-29T17:00:00Z"};
 assert.deepEqual(solarTimes(solar,"Europe/Copenhagen",now).map(row=>row.time),["06:00","19:00"]);
 assert.deepEqual(solarTimes({next_rising:"invalid",next_setting:"2026-03-28T15:00:00Z"},"UTC",now),[]);
 assert.deepEqual(solarTimes(undefined,"UTC",now),[]);
});
test("design 1 gives its digital clock the full card and leaves a gutter next to offers",()=>{
 const {widgets}=buildBoardTemplate("morning-dk");
 const clock=widgets.find(w=>w.kind==="clock"),offers=widgets.find(w=>w.kind==="wall-offers");
 assert.equal(clock.title,"");
 assert.ok(offers.x+offers.w<clock.x);
 assert.equal(buildBoardTemplate("today").widgets.find(w=>w.kind==="clock").title,"Dato og ur");
});
import {moonPhase} from "../custom_components/tiny_liveboard/frontend/clocks.js";
test("moon only displays supported sensor values",()=>{
 for(const state of ["unknown","unavailable","constructor","72%",undefined])
  assert.equal(moonPhase({"sensor.moon_phase":{state}}),null);
 for(const state of ["new_moon","waxing_crescent","first_quarter","waxing_gibbous","full_moon","waning_gibbous","last_quarter","waning_crescent"])
  assert.equal(moonPhase({"sensor.moon_phase":{state}}).kind,state);
 assert.equal(moonPhase({"sensor.moon":{state:"full_moon"}}).time,"Fuldmåne");
});
