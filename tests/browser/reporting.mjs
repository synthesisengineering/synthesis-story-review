// A real, direct browser client. No model, mocks or ChatGPT session.
import {chromium,webkit,devices} from "playwright-core";
import assert from "node:assert/strict";
import {join} from "node:path";
import {writeFile} from "node:fs/promises";
import {libraryTrial} from "../../library-reading.mjs";

const [origin,out,mode]=process.argv.slice(2);
const live=origin==="https://storyreview-mcp.synthesiswork.org";
assert.ok(live || /^http:\/\/127\.0\.0\.1:\d+$/.test(origin));
assert.ok(!mode || (!live && mode==="--record"));
for (const [name,engine,settings] of [
  ["desktop",chromium,{viewport:{width:1336,height:928}}],
  ["phone",webkit,{...devices["iPhone 13"],viewport:{width:390,height:844}}]
]) {
  const browser=await engine.launch({headless:true});
  try{
    const recording=mode==="--record" && name==="desktop";
    const recordVideo=recording ? {dir:out,size:settings.viewport} : undefined;
    const page=await browser.newPage({...settings,deviceScaleFactor:1,recordVideo});
    // Display time for the silent walkthrough. Assertions use Playwright readiness checks.
    const hold=ms=>recording ? page.waitForTimeout(ms) : Promise.resolve();
    page.setDefaultTimeout(16000);
    const calls=[],issues=[];
    page.on("pageerror",e=>issues.push(e.message));
    page.on("response",r=>{if(r.status()>=400) issues.push([r.url(),r.status()]);});
    await page.route("**/*",route=>{
      const req=route.request(), url=new URL(req.url());
      if(url.origin!==origin){issues.push("external route");return route.abort();}
      if(req.method()==="POST"){
        assert.equal(url.pathname,"/mcp");
        const msg=req.postDataJSON();
        calls.push(msg.method);
      }
      return route.continue();
    });
    const open=async path=>{
      const r=await page.goto(origin+path,{waitUntil:"domcontentloaded"});
      assert.equal(r.status(),200,path);
      assert.match(r.headers()["content-security-policy"],/default-src 'none'/);
    };
    const shot=async label=>page.screenshot({path:join(out,name+"-"+label+".png")});
    const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"horizontal overflow "+name);
    await open("/");
    const button=page.locator("#run");
    await button.waitFor({state:"visible"});
    assert.equal(calls.length,0);
    await fits();
    await shot("open");
    await hold(4000);
    if(name==="phone") assert.ok((await page.locator("select").boundingBox()).height>=44);
    for(let i=0;i<8;i++) {
      if(i) {
        if(name==="desktop") await page.locator("#list button").nth(i).click();
        else await page.getByLabel("Choose a reporting check").selectOption({index:i});
      }
      await page.locator("#practice").evaluate(n=>n.scrollIntoView({block:"start"}));
      await page.evaluate(()=>window.scrollBy(0,-22));
      const before=calls.length;
      await hold(2600);
      await button.click();
      const result=page.locator("#answer");
      try{await result.waitFor({state:"visible"});}
      catch(e){console.error(await page.locator("#status").innerText(),issues,calls);throw e;}
      assert.deepEqual(calls.slice(before),i<5?["initialize","notifications/initialized","tools/call"]:[]);
      await fits();
      const text=await result.innerText();
      if(i===0){
        assert.match(text,/78\.8/);
        assert.deepEqual(await result.locator(".scores strong").allTextContents(),["82","84","86","48","94"]);
        assert.match(text,/brass key/);
        assert.match(text,/six evenings/);
        assert.match(text,/discussion/);
        assert.match(text,/distinct visitors/);
        assert.match(text,/extra time/);
        assert.deepEqual(await result.locator("details").nth(0).locator("p").allTextContents(),libraryTrial.input.draft.split("\n\n"));
        assert.deepEqual(await result.locator("details").nth(1).locator("p").allTextContents(),libraryTrial.input.source.text.split("\n\n"));
        await shot("case-1");
        await hold(3800);
        await result.evaluate(n=>n.scrollIntoView({block:"start"}));
        await shot("reading");
        await hold(7200);
        for(let j=0;j<3;j++){
          const d=result.locator("details").nth(j);
          await d.locator("summary").click();
          assert.ok(await d.locator("p").first().isVisible());
          await d.evaluate(n=>n.scrollIntoView({block:"start"}));
          await fits();
          await shot("source-"+j);
          await hold(j===0?3800:5500);
          await d.locator("summary").click();
        }
      }else{
        assert.match(text,[null,/12 → 8/,/50%/,/no defined percentage/,/decision open/,/private records/,/How long/,/password private/][i]);
        if(i===1) assert.doesNotMatch(text,/100% more|2×/);
        if(i===2){
          assert.match(text,/12 more distinct visitors/);
          assert.match(text,/1\.5× the earlier count/);
          assert.match(text,/24 to 36 distinct visitors/);
          assert.match(text,/hourly average.*counts for each hour/i);
          assert.equal(text.match(/50%/g)?.length,1);
          assert.doesNotMatch(text,/per hour/);
        }
        if(i===3) assert.doesNotMatch(text,/×|%|Infinity|NaN/);
        await shot("case-"+(i+1));
        await hold(i<5?5200:4000);
      }
    }
    assert.equal(calls.length,15);
    if(recording){
      await page.evaluate(()=>window.scrollTo(0,0));
      await hold(1800);
    }
    for(const path of ["/privacy","/terms","/support"]){
      await open(path);
      await fits();
      assert.equal(await page.locator("h1").count(),1);
    }
    assert.deepEqual(issues,[]);
    if(recording){
      const video=page.video();
      await page.close();
      await video.saveAs(join(out,"walkthrough.webm"));
    }
    const proof={origin,name,at:new Date().toISOString(),width:settings.viewport.width,tools:5,localOnly:3,calls,words:553,paragraphs:9,ratings:[82,84,86,48,94],issues};
    await writeFile(join(out,name+".json"),JSON.stringify(proof,null,2)+"\n",{flag:"wx"});
    console.log(name,"passed: 5 direct checks, 3 no-send exercises, complete library, ratings, records and legal pages");
  }finally{await browser.close();}
}
