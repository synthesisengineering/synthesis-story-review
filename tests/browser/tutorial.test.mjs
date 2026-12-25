import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {resolve, sep, extname} from "node:path";
import {fileURLToPath} from "node:url";
import test from "node:test";
import {chromium, webkit} from "playwright-core";

const root = process.env.TUTORIAL_ROOT || fileURLToPath(new URL("../../", import.meta.url));
const engine = process.env.STORY_REVIEW_TEST_BROWSER === "webkit" ? webkit : chromium;

async function open(t,width,javaScriptEnabled=true) {
  const server=createServer(async (req,res)=>{
    const path=resolve(root, "."+new URL(req.url,"http://localhost").pathname);
    if (!path.startsWith(resolve(root)+sep)) return res.writeHead(403).end();
    try {
      const data=await readFile(path);
      const mime={".html":"text/html",".mjs":"text/javascript",".js":"text/javascript",".css":"text/css",".json":"application/json",".mp4":"video/mp4"};
      res.writeHead(200,{"Content-Type":(mime[extname(path)]||"text/plain")+"; charset=utf-8"}).end(data);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>server.close());
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width,height:810},javaScriptEnabled,reducedMotion:"reduce"});
  const base="http://127.0.0.1:"+server.address().port+"/";
  const errors=[], transfers=[];
  await context.route("**/*",route=>{
    const r=route.request();
    // WebKit paints its media controls using local blob images, even before play.
    if (r.method()==="GET" && r.url().startsWith("blob:"+base) && r.resourceType()==="image") return route.continue();
    if(!r.url().startsWith(base)||r.method()!=="GET") {
      transfers.push(r.method()+" "+new URL(r.url()).pathname);
      return route.abort();
    }
    if (new URL(r.url()).pathname.startsWith("/api/") && !page.url().includes("index.html")) {
      transfers.push(r.method()+" "+new URL(r.url()).pathname);
      return route.abort();
    }
    if(r.url().includes("/api/review")) return route.fulfill({json:{installation:"public",provider:"OpenAI",maxCharacters:48000,allowance:{limit:1000,remaining:80}}});
    return route.continue();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror",e=>errors.push(e.message));
  t.after(()=>{assert.deepEqual(errors,[]); assert.deepEqual(transfers,[]);});
  return {page,base};
}

const fits=async page=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
for(const width of [360,1220]) test("An editor makes three independent calls and revisits a choice at "+width,async t=>{
  const {page,base}=await open(t,width);
  await page.goto(base+"tutorial.html");
  const exercise=page.locator("#first-read");
  await fits(page);
  await exercise.locator("button[data-pick]").first().focus();
  await page.keyboard.press("Enter");
  await exercise.getByText(/street level/i).waitFor();
  await exercise.locator("[data-pick]").nth(1).click();
  await exercise.locator("[data-next]").click();
  await exercise.locator("[data-pick]").first().click();
  await exercise.locator("[data-next]").click();
  await exercise.locator("[data-pick]").nth(1).click();
  await exercise.locator("[data-next]").click();
  assert.match(await exercise.innerText(),/Your edit/);
  assert.match(await exercise.innerText(),/footbridge/);
  await fits(page);
  await exercise.locator("[data-back]").click();
  assert.equal(await exercise.locator('[aria-pressed="true"]').count(),1);
  await exercise.locator("[data-restart]").click();
  assert.equal(await exercise.locator('[aria-pressed="true"]').count(),0);
  const original=await page.locator("#example-draft").innerText();
  assert.match(original,/Walking across Mill Street/);
  await page.locator("#practice-start").click();
  // The draft field exists while the saved review is still loading.
  const ratings=page.locator("#practice-result .quality-row");
  await ratings.first().waitFor();
  assert.equal(await page.locator("#practice-draft").inputValue(),original);
  assert.equal(await ratings.count(),5);
  await fits(page);
});
test("A walkthrough targets the live control and never touches a writer’s material",async t=>{
  const {page,base}=await open(t,390);
  await page.goto(base+"index.html");
  await page.fill("#content","A draft on deadline.");
  await page.fill("#source-text","A separate record.");
  await page.locator("#tour-start").click();
  for(const id of ["content","writer-question","source-text","reader-assignment","provider-disclosure","analyze-button"]){
    assert.equal(await page.locator(".tour-target").getAttribute("id"),id);
    await fits(page);
    await page.locator("#tour-next").click();
  }
  assert.equal(await page.locator(".tour-target").count(),0);
  assert.equal(await page.locator("#tour-start").evaluate(n=>n===document.activeElement),true);
  await page.locator("#tour-start").click();
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#tour-box").isVisible(),false);
  assert.equal(await page.inputValue("#content"),"A draft on deadline.");
  assert.equal(await page.inputValue("#source-text"),"A separate record.");
});
test("A reader with scripts disabled can follow the examples and print the desk card",async t=>{
  const {page,base}=await open(t,320,false);
  await page.goto(base+"tutorial.html#desk-card");
  await page.getByRole("heading",{name:"Review a story together"}).waitFor();
  await fits(page);
  assert.equal(await page.locator("#example-record p").count(),2);
  assert.ok(await page.locator("#practice-fallback").isVisible());
  assert.ok(await page.locator("#quick-lesson").isVisible());
});

test("A pair can download notes, undo a clear and open an independent lesson",async t=>{
  const {page,base}=await open(t,375);
  await page.goto(base+"tutorial.html#desk-card");
  const draft="Retain the sentence about the sign. <b>field notes</b>.";
  await page.locator("[data-note=Keep]").fill(draft);
  await page.locator("#clear-card").click();
  assert.equal(await page.locator("[data-note=Keep]").inputValue(),"");
  await page.locator("#undo-clear").click();
  assert.equal(await page.locator("[data-note=Keep]").inputValue(),draft);
  assert.equal(await page.locator(".paper-answer b").count(),0);
  const downloaded = page.waitForEvent("download");
  await page.locator("#download-card").click();
  const text=await readFile(await (await downloaded).path(),"utf8");
  assert.ok(text.includes(draft));
  assert.ok(!text.includes("data-note"));
  await page.evaluate(()=>{window.print=()=>{};});
  await page.locator("#print-card").click();
  await page.emulateMedia({media:"print"});
  assert.equal(await page.locator("#first-read").isVisible(),false);
  assert.equal(await page.locator(".paper-answer").nth(1).innerText(),draft);
  await page.evaluate(()=>window.dispatchEvent(new Event("afterprint")));
  await page.emulateMedia({media:"screen"});
  await page.goto(base+"tutorial.html#ratings");
  assert.equal(await page.locator("#ratings").evaluate(el=>el.open),true);
  await fits(page);
});

test("A tour link works on an empty draft, skips unavailable fields and can go back",async t=>{
  const {page,base}=await open(t,320);
  await page.goto(base+"index.html#tour");
  const step=async id=>assert.equal(await page.locator(".tour-target").getAttribute("id"),id);
  await step("content");
  await page.locator("#tour-next").click();
  await step("source-text");
  await page.locator("#tour-back").click();
  await step("content");
  await page.locator("#tour-close").click();
  assert.equal(await page.inputValue("#content"),"");
  await fits(page);
});

test("The tutorial clip is an optional local MP4, with a text alternative and no autoplay",async t=>{
  const {page,base}=await open(t,360);
  await page.goto(base+"tutorial.html");
  assert.equal(await page.locator("#film video").count(),0);
  await page.goto(base+"tutorial.html#film");
  await page.locator("#film video").waitFor();
  assert.equal(await page.locator("#film").evaluate(el=>el.open),true);
  assert.equal(await page.locator("#film-text li").count(),8);
  assert.equal(await page.locator("#film video").evaluate(el=>el.paused && el.controls && !el.autoplay && el.preload==="none"),true);
  const file=await readFile(resolve(root,"footbridge-tour.mp4"));
  assert.equal(file.toString("ascii",4,8),"ftyp");
  await fits(page);
});

test("Both installed editors can seek in the lesson without fetching unrelated files",async()=>{
  const {tutorialVideo}=await import("../../hosting/tutorial-video.mjs");
  const clip=Buffer.from("0123456789");
  const probe=tutorialVideo(clip,"GET","bytes=0-1");
  assert.equal(probe.status,206);
  assert.equal(probe.headers.get("Content-Range"),"bytes 0-1/10");
  assert.equal(probe.headers.get("Content-Type"),"video/mp4");
  assert.equal(await probe.text(),"01");
  assert.equal(await tutorialVideo(clip,"GET","bytes=-3").text(),"789");
  assert.equal(await tutorialVideo(clip,"GET","bytes=7-").text(),"789");
  assert.equal(await tutorialVideo(clip,"GET","bytes=7-99").text(),"789");
  assert.equal(tutorialVideo(clip,"GET","bytes=12-").status,416);
  assert.equal(tutorialVideo(clip,"GET","bytes=1-0").status,416);
  const head=tutorialVideo(clip,"HEAD");
  assert.equal(head.headers.get("Content-Length"),"10");
  assert.equal(await head.text(),"");
  assert.equal(await tutorialVideo(clip,"GET").text(),"0123456789");
});
test("Typing a record or adding another during the tour keeps each source intact",async t=>{
  const {page,base}=await open(t,390);
  await page.goto(base+"index.html#tour");
  await page.locator("#tour-next").click();
  assert.equal(await page.locator(".tour-target").getAttribute("id"),"source-text");
  assert.equal(await page.locator("#reporting-records > :not(fieldset)").count(),0);
  await page.fill("#source-name","Notice");
  await page.fill("#source-text","A footbridge will close.");
  await page.click("#add-reporting-record");
  const records=page.locator("#reporting-records fieldset");
  assert.equal(await records.count(),2);
  await records.last().locator("[data-record-text]").fill("A second source.");
  await page.click("#tour-close");
  assert.equal(await page.inputValue("#source-text"),"A footbridge will close.");
  assert.equal(await records.last().locator("[data-record-text]").inputValue(),"A second source.");
});
