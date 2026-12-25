import assert from "node:assert/strict";
import {readFile, readdir} from "node:fs/promises";
import {join, resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {chromium, webkit} from "playwright-core";
import test from "node:test";

const folder=resolve(process.argv[2]);
const source=pathToFileURL(folder+"/").href;

for(const [kind,engine,width] of [["chromium",chromium,1210],["webkit",webkit,390]]) {
  if (process.env.STORY_REVIEW_TEST_BROWSER && process.env.STORY_REVIEW_TEST_BROWSER!==kind) continue;
  test("The extracted course works offline in "+kind,async t=>{
    const b=await engine.launch();
    t.after(()=>b.close());
    const context=await b.newContext({viewport:{width,height:850},reducedMotion:"reduce"});
    context.setDefaultTimeout(6500);
    const calls=[],errors=[];
    await context.route(/^https?:/,route=>{calls.push(route.request().url());return route.abort();});
    const p=await context.newPage();
    p.on("pageerror",err=>errors.push(err.message));
    const open=async file=>{
      await p.goto(source+file);
      await p.waitForLoadState("load");
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,file);
    };
    await open("tutorial.html");
    const film=p.locator("#film");
    await film.locator(":scope > summary").click();
    const video=film.locator("video");
    const playable=await video.evaluate(async el=>{
      if (!el.canPlayType("video/mp4")) return "unsupported";
      try {await el.play(); el.pause(); return [el.duration,el.videoWidth,el.videoHeight];}
      catch (error) {return error.name+" "+error.message;}
    });
    t.diagnostic(JSON.stringify(playable));
    if(playable!=="unsupported")assert.deepEqual(playable,[64,1280,720]);
    await p.locator("[data-pick]").nth(1).click();
    await p.locator("[data-next]").click();
    await p.locator("[data-pick]").first().click();
    await p.locator("[data-next]").click();
    await p.locator("[data-pick]").first().click();
    await p.locator("[data-next]").click();
    assert.match(await p.locator("#choice-list").innerText(),/footbridge will close/);
    await p.locator("#practice-start").click();
    await p.locator(".reporting-notebook summary").click();
    await p.locator(".reporting-notebook input").first().check();
    const note=p.waitForEvent("download");
    await p.getByRole("button",{name:"Download notebook",exact:true}).click();
    assert.match(await readFile(await (await note).path(),"utf8"),/alternate route/);
    await p.locator(".fact-panel > summary").click();
    await p.locator(".fact-link").filter({hasText:"Leave ten minutes earlier"}).click();
    const card=p.locator(".writing-note:visible");
    await card.getByRole("button",{name:"Adapt",exact:true}).click();
    await card.getByLabel("Your version").fill("Allow ten extra minutes on foot.");
    await card.getByRole("button",{name:"Use my version",exact:true}).click();
    assert.match(await p.inputValue("#practice-draft"),/Allow ten extra minutes on foot/);
    await p.locator('[data-note="Check"]').fill("Ask which crossing closes.");
    const notes=p.waitForEvent("download");
    await p.locator("#download-card").click();
    assert.ok((await readFile(await (await notes).path(),"utf8")).includes("Ask which crossing closes."));
    const [tour]=await Promise.all([context.waitForEvent("page"),p.locator('#own-story a[href="index.html#tour"]').click()]);
    await tour.locator("#tour-box").waitFor();
    assert.ok(await tour.locator("#analyze-button").isDisabled());
    assert.match(await tour.inputValue("#content"),/Mill Street/);
    for(let i=0;i<6;i++)await tour.locator("#tour-next").click();
    assert.equal(await tour.locator("#tour-box").isVisible(),false);
    await tour.close();
    assert.equal(await p.inputValue('[data-note="Check"]'),"Ask which crossing closes.");
    await open("article-example.html");
    const plan=p.getByRole("region",{name:"Your editing plan"});
    await plan.locator(".review-keep").getByRole("button",{name:"Keep",exact:true}).click();
    await plan.locator(".review-change").getByRole("button",{name:"Use",exact:true}).click();
    await p.getByRole("button",{name:"Compare the saved readings",exact:true}).click();
    assert.match(await p.inputValue("#practice-draft"),/gate logged 12 entries/i);
    await open("compare.html#library");
    await p.getByRole("heading",{name:"What the two reviews found"}).waitFor();
    for (const name of await readdir(folder)) if(name.endsWith(".html")) {
      await open(name);
      const missing=await p.evaluate(()=>[...document.links].filter(a=>a.getAttribute("href")?.startsWith("#") && a.hash && !document.getElementById(a.hash.slice(1))).map(a=>a.hash));
      assert.deepEqual(missing,[],name);
    }
    assert.deepEqual(calls,[]);
    assert.deepEqual(errors,[]);
  });
}
