"""Optional real-browser smoke test of information modules with a simulated HA API.

Requires Playwright and local Chromium. No real services or external sites are contacted.
Run from any directory: python scripts/test-information-browser.py
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CHROMIUM = shutil.which("chromium") or shutil.which("chromium-browser") or shutil.which("google-chrome")
if not CHROMIUM:
    raise SystemExit("Local Chromium is required")


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


SCENARIOS = {
    "prices: valid quarter, local sensor fallback, reused-root race": r"""
      const {priceContent}=await mod('price-view.js');
      const root=container(), old=deferred(); let profile='old';
      const next=new Date(Date.now()+3600000).toISOString();
      const values={electricity:{value:-.12,average:.5,today:[{date:next,value:1}],quarters:[{date:next,value:.23}],zone:'DK2'},fuel:{value:13.79,name:'Teststation',distance:1.5}};
      const board={newsProfileName:()=>profile,_hass:{user:{id:'tester'},config:{time_zone:'Europe/Copenhagen'},states:{'sensor.power':{state:'not numeric',attributes:{}}},callWS:msg=>msg.profile==='old'?old.promise:Promise.resolve(values)}};
      priceContent(root,board,{entity:'sensor.power'},false); await pause(0);
      profile='new';priceContent(root,board,{entity:'sensor.power'},false);
      await until(()=>root.textContent.includes('Teststation'));
      assert(root.textContent.includes('0,12'),'negative spot price and fallback');
      assert(root.textContent.includes('0,23'),'quarter-price selection');
      old.resolve({electricity:{value:99},fuel:{value:99,name:'OLD'}});await pause(50);
      assert(!root.textContent.includes('OLD')&&root.textContent.includes('Teststation'),'stale result replaced current card');
    """,
    "offers: current products, unavailable source, replaced render": r"""
      const {shopContent}=await mod('offers-view.js');
      const root=container(), old=deferred();let profile='old';
      const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Copenhagen'});
      const item=name=>({name,price:12.95,image:'https://example.test/product.png',valid_from:today,valid_until:today});
      const board={newsProfileName:()=>profile,previewMode:false,_hass:{user:{id:'tester'},states:{},callWS:msg=>msg.retailer==='rema'?(msg.profile==='old'?old.promise:Promise.resolve({items:[item('NY VARE')]})):Promise.resolve(msg.retailer==='netto'?{items:[],unavailable:true}:{items:[]})}};
      shopContent(root,board,{},false);await pause(0);
      const cleanup=root.offerCleanup;
      profile='new';root.replaceChildren();shopContent(root,board,{},false);
      assert(root.offerCleanup!==cleanup,'render cleanup not replaced');
      await until(()=>root.textContent.includes('NY VARE')&&root.textContent.includes('midlertidigt utilgængelige'));
      old.resolve({items:[item('GAMMEL VARE')]});await pause(50);
      assert(!root.textContent.includes('GAMMEL VARE'),'old-profile products leaked');
      assert(root.querySelectorAll('.wall-offer-row').length===1,'duplicate offers');
      root.offerCleanup();
    """,
    "news: reader refresh and partial source failure": r"""
      const {newsContent}=await mod('news-view.js');const root=container(),header=document.createElement('header');header.append(document.createElement('button'));document.body.prepend(header);
      const item=title=>({title,body:'Artikeltekst',source:'DR',url:'https://example.test/article',article_complete:true,published:Date.now()/1000});
      const board={newsProfileName:()=>'',newsFailures:s=>Object.keys(s||{}).filter(k=>!s[k].ok).join(', ')+' utilgængelig',_hass:{config:{time_zone:'Europe/Copenhagen'},callWS:async msg=>msg.type==='tiny_liveboard/news'?{items:[item('NY OVERSKRIFT')],status:{'TV 2':{ok:false}}}:{items:[]}}};
      newsContent(root,board,[item('FØR')],{},header);
      assert(root.textContent.includes('FØR'),'initial article missing');
      [...header.querySelectorAll('button')].find(b=>b.textContent==='Opdatér').click();
      await until(()=>root.textContent.includes('NY OVERSKRIFT')&&root.textContent.includes('TV 2 utilgængelig'));
      assert(!root.textContent.includes('FØR'),'old article remained');
    """,
    "calendar: partial-data and limit indicators, read-only UI": r"""
      const {agendaContent}=await mod('agenda-view.js');
      const dialog=document.createElement('dialog'),header=document.createElement('header'),root=document.createElement('div');header.append(document.createElement('button'));dialog.append(header,root);document.body.append(dialog);dialog.show();
      const board={newsProfileName:()=>'',_hass:{config:{time_zone:'Europe/Copenhagen'},states:{},callWS:async()=>({items:[],unavailable:true,truncated:true,writable:[]})}};
      agendaContent(root,board,dialog,header);
      await until(()=>root.textContent.includes('Viser de første 300'));
      assert(root.textContent.includes('midlertidigt utilgængelig'),'partial calendar hidden');
      assert([...root.querySelectorAll('button')].find(b=>b.textContent==='+ Ny aftale').disabled,'read-only calendar allowed writing');
      dialog.close();dialog.remove();
    """,
    "devices: stale action rejected, supported action sent once to mock": r"""
      const {openWallView}=await mod('wall.js');let sent=[];
      const entity={state:'off',attributes:{friendly_name:'Testlys'}};
      const board={wallLayout:true,showDashboardDialog(d){document.body.append(d);d.show()},_hass:{states:{'light.test':entity},callService:async(...args)=>{sent.push(args);entity.state='on'}}};
      openWallView(board,'devices',{wallDevices:['light.test','light.test']});
      const dialog=document.querySelector('dialog');const getPower=()=>[...dialog.querySelectorAll('button')].find(b=>b.textContent==='Tænd');
      assert(dialog.querySelectorAll('.wall-device').length===1,'duplicate device');
      entity.state='unavailable';getPower().click();await pause(25);
      assert(sent.length===0,'stale action reached service');
      entity.state='off';await until(()=>!!getPower(),3500);getPower().click();await until(()=>sent.length===1);
      assert(JSON.stringify(sent[0])===JSON.stringify(['light','turn_on',{entity_id:'light.test'}]),'incorrect service or entity');
      await until(()=>[...dialog.querySelectorAll('button')].some(b=>b.textContent==='Sluk'));
      dialog.close();dialog.remove();
    """,
    "clocks: digital date/time, analog DOM and news clock": r"""
      const {refreshWidgetClock,refreshNewsClock}=await mod('clocks.js');const root=container();const hass={config:{time_zone:'Europe/Copenhagen'}};
      refreshWidgetClock(root,{clockDate:true,clockStyle:'digital',clockFormat:'24'},hass);
      assert(root.textContent.includes(' · '),'digital clock/date missing');
      refreshWidgetClock(root,{clockDate:false,clockStyle:'analog',clockSeconds:true},hass);
      assert(root.querySelector('svg[role=img]')&&root.querySelectorAll('svg line').length===15,'analog clock not rendered');
      root.replaceChildren(document.createElement('strong'),document.createElement('small'));
      refreshNewsClock(root,{clockFormat:'24'},hass);
      assert(root.firstElementChild.textContent&&root.lastElementChild.textContent,'ticker clock missing');
    """,
}

PREFIX = r"""async ({scenario})=>{
 const mod=name=>import('/custom_components/tiny_liveboard/frontend/'+name);
 const assert=(ok,message)=>{if(!ok)throw Error(message)};
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const until=async(fn,timeout=3000)=>{const end=Date.now()+timeout;while(!fn()){if(Date.now()>end)throw Error('Timed out waiting for expected DOM');await pause(20)}};
 const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
 const container=()=>{const el=document.createElement('div');document.body.append(el);return el};
 await (new Function('mod','assert','pause','until','deferred','container','return (async()=>{'+scenario+'})()'))(mod,assert,pause,until,deferred,container);
 return true;
}"""


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=CHROMIUM, headless=True, args=["--no-sandbox"])
            print("Browser:", browser.version, flush=True)
            for name, scenario in SCENARIOS.items():
                page = browser.new_page(viewport={"width": 390, "height": 844}, timezone_id="Europe/Copenhagen", locale="da-DK")
                errors = []
                page.on("pageerror", lambda err: errors.append(str(err)))
                def route_request(route):
                    if route.request.url.startswith(base + "/"):
                        if route.request.url.endswith("/tlb-smoke.html"):
                            route.fulfill(content_type="text/html", body="<!doctype html><html lang='da'><body></body></html>")
                        else:
                            route.continue_()
                    elif route.request.url.startswith("https://example.test/") and route.request.resource_type == "image":
                        route.fulfill(content_type="image/svg+xml", body='<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>')
                    else:
                        route.abort()
                page.route("**/*", route_request)
                page.goto(base + "/tlb-smoke.html")
                try:
                    assert page.evaluate(PREFIX, {"scenario": scenario})
                    assert not errors, errors
                    print("PASS", name, flush=True)
                finally:
                    page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print(f"Browser smoke: {len(SCENARIOS)}/{len(SCENARIOS)} passed (simulated HA; no external services)", flush=True)


if __name__ == "__main__":
    main()
