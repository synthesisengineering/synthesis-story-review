// Simulate the MCP Apps host only. The card and tool results are the real ones.
// Keep the iframe in an opaque sandbox and reject all network traffic.
import test from "node:test";
import assert from "node:assert/strict";
import {join} from "node:path";
import {chromium,webkit} from "playwright-core";
import {attendanceHTML} from "../../hosting/reporting/attendance-view.mjs";
import {runTool} from "../../hosting/reporting/tools.mjs";

const phone=process.env.STORY_REVIEW_TEST_BROWSER==="webkit";
const screenshots=process.env.STORY_REVIEW_TEST_SCREENSHOTS;
const compare=(a,b,t=120,u=t,unit="distinct_visitors")=>
  runTool("compare_attendance_counts",{unit,earlierCount:a,laterCount:b,earlierMinutes:t,laterMinutes:u});

test("the chat card shows all three comparisons even when the host omits one in prose",async t=>{
  const engine=phone?webkit:chromium;
  const browser=await engine.launch({headless:true});
  t.after(()=>browser.close());
  const width=phone?340:680;
  const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1});
  const issues=[];
  page.on("pageerror",e=>issues.push(e.message));
  await page.route("**/*",route=>{issues.push(route.request().url());return route.abort();});
  await page.setContent('<style>body{margin:0}iframe{border:0;width:100%}</style><iframe sandbox="allow-scripts" title="Attendance"></iframe>');
  await page.evaluate(html=>{
    const frame=document.querySelector("iframe");
    window.events=[];
    window.send=data=>frame.contentWindow.postMessage({jsonrpc:"2.0",...data},"*");
    window.addEventListener("message",e=>{
      if(e.source!==frame.contentWindow || e.data.jsonrpc!=="2.0") return;
      window.events.push(e.data);
      if(e.data.method==="ui/initialize") {
        window.send({id:e.data.id,result:{protocolVersion:e.data.params.protocolVersion,
          hostInfo:{name:"Local test",version:"1"},hostCapabilities:{},hostContext:{theme:"light"}}});
      }
      if(e.data.method==="ui/notifications/size-changed") frame.height=e.data.params.height;
    });
    frame.srcdoc=html;
  },attendanceHTML);
  page.setDefaultTimeout(5000);
  await page.waitForFunction(()=>window.events.some(m=>m.method==="ui/notifications/initialized"));
  const view=page.frameLocator("iframe");
  const box=view.locator("main");
  const notify=(method,params)=>page.evaluate(data=>window.send(data),{method:"ui/notifications/"+method,params});
  const height=()=>box.evaluate(el=>Math.ceil(el.getBoundingClientRect().height));
  const fits=async()=>{
    assert.ok(await box.evaluate(el=>el.scrollWidth<=el.clientWidth && document.documentElement.scrollWidth<=innerWidth));
    await page.waitForFunction(h=>Number(document.querySelector("iframe").height)===h,await height());
  };
  const start=async ({structuredContent:{earlier,later,unit}})=>{
    const previous=await height();
    await notify("tool-input",{arguments:{unit,earlierCount:earlier.count,laterCount:later.count,
      earlierMinutes:earlier.minutes,laterMinutes:later.minutes}});
    await view.getByText("Checking the counts…",{exact:true}).waitFor();
    assert.equal(await view.locator("h2, .period, dd, details").count(),0);
    assert.ok(await height()>=previous,"Loading collapsed the comparison before the new counts arrived");
  };
  const show=async result=>{
    await start(result);
    await notify("tool-result",result);
    const heading=view.locator("h2");
    try {
      await heading.waitFor({state:"visible"});
      await fits();
      const rect=await heading.boundingBox(),frame=await page.locator("iframe").boundingBox();
      assert.ok(rect && frame && rect.height>0 && rect.width>0 && rect.y>=frame.y &&
        rect.y+rect.height<=frame.y+frame.height+1,"Heading must fit the chat frame");
    } catch(error) {
      t.diagnostic(JSON.stringify(await box.evaluate(el=>{
        const h=el.querySelector("h2");
        return {viewport:[innerWidth,innerHeight],panel:el.getBoundingClientRect(),heading:h?.getBoundingClientRect(),
          visible:h?.checkVisibility?.(),visibility:h && getComputedStyle(h).visibility};
      })));
      throw error;
    }
  };
  const values=()=>view.locator("dd").allTextContents();
  const shot=async label=>{
    await fits();
    if(screenshots) await box.screenshot({path:join(screenshots,(phone?"phone":"desktop")+"-card-"+label+".png")});
  };
  const first=compare(24,36);
  await show(first);
  assert.deepEqual(await values(),["+12","1.5×","+50%"]);
  assert.deepEqual(await view.locator(".period b").allTextContents(),["24","36"]);
  assert.match(await box.innerText(),/120 minutes in each period/);
  assert.doesNotMatch(await box.innerText(),/12 to 18|visitors per hour/);
  await shot("visitors");
  await view.locator("summary").press("Enter");
  assert.match(await box.innerText(),/counts for each hour/);
  assert.match(await box.innerText(),/cannot establish a cause/);
  await notify("host-context-changed",{theme:"dark"});
  await view.locator('html[data-theme="dark"]').waitFor();
  await shot("expanded");
  await notify("host-context-changed",{theme:"light"});
  await show(compare(12,24,60,180,"entries"));
  assert.deepEqual(await values(),["12","8"]);
  assert.match(await box.innerText(),/Entries alone cannot/);
  assert.doesNotMatch(await box.innerText(),/×|%/);
  await shot("entries");
  await show(compare(11,33,60,180));
  assert.deepEqual(await values(),[]);
  assert.doesNotMatch(await box.innerText(),/22 more|×|%|per hour/);
  await show(compare(0,9,60,60,"entries"));
  assert.deepEqual(await values(),["+9","Undefined"]);
  assert.doesNotMatch(await box.innerText(),/×|%|Infinity|NaN/);
  await shot("zero");
  await show(compare(40,30));
  assert.deepEqual(await values(),["-10","0.75×","−25%"]);
  await show(compare(20,20));
  assert.deepEqual(await values(),["0","1×","0%"]);
  await show(compare(1000000000,999999999));
  assert.doesNotMatch((await values()).join(" "),/\b1×|−0%/);
  await fits();
  await show(compare(1,1000000000));
  await fits();
  // A message from inside the view cannot masquerade as the host.
  await box.evaluate(()=>window.postMessage({jsonrpc:"2.0",method:"ui/notifications/tool-cancelled"},"*"));
  await notify("host-context-changed",{theme:"dark"});
  await view.locator('html[data-theme="dark"]').waitFor();
  assert.ok((await values()).length>0);
  await notify("tool-cancelled",{});
  await view.getByText("Comparison cancelled.").waitFor();
  assert.equal(await view.locator("dd").count(),0);
  for(const invalid of [{isError:true}, {structuredContent:{}},
    {structuredContent:{...first.structuredContent,totalRatio:99}},
    {structuredContent:{...first.structuredContent,unit:"<img src=invalid>"}}]) {
    await show(first);
    await notify("tool-result",invalid);
    await view.getByText(/comparison is unavailable/).waitFor();
    assert.equal(await view.locator("dd, img").count(),0);
  }
  // A short terminal message should give the extra space back to the conversation.
  for(const cancelled of [true,false]) {
    await show(first);
    const fullHeight=await height();
    await start(first);
    if(cancelled) await notify("tool-cancelled",{});
    else await notify("tool-result",{isError:true});
    await view.getByText(cancelled?"Comparison cancelled.":/comparison is unavailable/).waitFor();
    await fits();
    assert.ok(await height()<fullHeight);
  }
  await page.evaluate(()=>window.send({id:9,method:"ui/resource-teardown",params:{reason:"done"}}));
  await page.waitForFunction(()=>window.events.some(m=>m.id===9 && m.result));
  assert.equal(await box.innerText(),"");
  const events=await page.evaluate(()=>window.events);
  assert.deepEqual([...new Set(events.map(m=>m.method).filter(Boolean))],
    ["ui/initialize","ui/notifications/initialized","ui/notifications/size-changed"]);
  for(const event of events.filter(m=>m.method==="ui/notifications/size-changed"))
    assert.deepEqual(Object.keys(event.params).sort(),["height","width"]);
  assert.deepEqual(issues,[]);
});
