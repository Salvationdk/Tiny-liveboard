import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
const frontend=new URL("../custom_components/tiny_liveboard/frontend/",import.meta.url);

test("Google tools in actual Studio: per-service opt-in, private projections, no writes without confirmation",
  {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1024,height:690}});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(!url.pathname.endsWith(".js"))return route.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"});
    return readFile(new URL(url.pathname.slice(1),frontend)).then(body=>route.fulfill({contentType:"text/javascript",body}));
  });
  await page.goto("https://google-fixture.test/tiny-liveboard-studio");
  await page.evaluate(async()=>{
    await import("/display.js");
    const connection=new EventTarget();
    connection.connected=true;
    connection.subscribeMessage=async()=>()=>{};
    const panel=document.createElement("tiny-liveboard-panel");
    document.body.append(panel);
    window.calls=[];
    let grant=false, pending=false;
    const profile={profiles:{Morgen:{}},_liveboard_ids:{Morgen:"a".repeat(32)}};
    panel.hass={connection,user:{is_admin:true,id:"owner"},states:{},config:{time_zone:"Europe/Copenhagen"},
      callWS:async msg=>{
        calls.push(msg);
        if(msg.type==="tiny_liveboard/get")return profile;
        if(!msg.action)return [];
        const status={configured:true,linked:true,pending,calendar_linked:true,email:"test@example.test",
          services:{tasks:grant,gmail:true,drive:true,contacts:true,photos:true,youtube:true}};
        if(msg.action==="begin_service"){pending=true;return {...status,pending:true,authorization_url:"https://accounts.google.com/o/oauth2/v2/auth?state=fixture"};}
        if(msg.action==="status")return {...status,confirm_email:pending?"test@example.test":""};
        if(msg.action==="confirm"){grant=true;pending=false;return {...status,pending:false,services:{...status.services,tasks:true}};}
        if(msg.action==="service_preview"){
          return {...status,service_result:msg.service==="tasks"?{items:[{title:"<img src=private>"}]}:
            {items:[],inbox:{unread:2,total:12}}};
        }
        if(msg.action==="youtube_lookup")return {...status,service_result:{items:[{title:"Eksempel",channel:"Video",duration:"PT1M"}]}};
        if(msg.action==="photos_start")return {...status,service_result:{picker_url:"https://photos.google.com/picker/example"}};
        if(msg.action==="photos_finish")return {...status,service_result:{ready:true,items:[{title:"Testbillede",mime:"image/png",
          image:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=="}]}};
        return status;
      }};
  });
  await page.getByRole("button",{name:"Skærme og profiler",exact:true}).click();
  await page.getByText("Google-konto",{exact:true}).click();
  await page.getByRole("button",{name:"Åbn Google-indstillinger"}).click();
  await page.getByRole("button",{name:"Tjek kontostatus"}).click();
  await page.getByText("Andre private Google-tjenester").click();
  assert.equal(await page.getByRole("button",{name:"Se åbne opgaver"}).isVisible(),false);
  await page.getByRole("button",{name:"Godkend Google Tasks",exact:true}).click();
  assert.match(await page.getByRole("link",{name:"Åbn Google-godkendelsen i browseren"}).getAttribute("href"),/^https:\/\/accounts.google.com/);
  await page.getByRole("button",{name:"Tjek kontostatus"}).click();
  await page.getByRole("button",{name:"Bekræft denne Google-konto"}).click();
  await page.getByRole("button",{name:"Se åbne opgaver"}).click();
  await page.getByText("<img src=private>",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Se antal ulæste i indbakken"}).click();
  await page.getByText("2 ulæste ud af 12 i indbakken.",{exact:true}).waitFor();
  await page.getByLabel("YouTube-video-id",{exact:true}).fill("AbCd0123456");
  await page.getByRole("button",{name:"Slå video op"}).click();
  await page.getByText("Eksempel · Video · PT1M",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Start fotovalg"}).click();
  assert.equal(await page.getByRole("link",{name:/Åbn Google Fotos/}).getAttribute("href"),"https://photos.google.com/picker/example");
  await page.getByRole("button",{name:"Vis valgte billeder"}).click();
  await page.getByRole("img",{name:"Testbillede"}).waitFor();
  await page.getByRole("button",{name:"Hent gemte LiveBoards"}).click();
  await page.getByLabel("Gemte LiveBoards til backup").selectOption("Morgen");
  // Playwright automatically dismisses unhandled confirmations.
  await page.getByRole("button",{name:"Gem visningsbackup i Drive"}).click();
  assert.equal(await page.evaluate(()=>calls.filter(m=>m.action==="drive_backup").length),0);
  assert.deepEqual(errors,[]);
});
