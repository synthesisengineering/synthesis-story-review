// Produce a silent, open-captioned walkthrough from the packaged, fictional review.
// Run with the Playwright dependency locked in tests/browser. No running server or API key.
import {chromium} from "../tests/browser/node_modules/playwright-core/index.mjs";
import {execFileSync} from "node:child_process";
import {mkdtemp, readFile, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {dirname, join, resolve} from "node:path";
import {pathToFileURL} from "node:url";

import {createHash} from "node:crypto";
import {isDeepStrictEqual} from "node:util";

const [pageFile, movieFile] = process.argv.slice(2);
if (!pageFile || !movieFile) throw new Error("Pass the packaged tutorial HTML and a new MP4 path.");
const verify = movieFile === "--check";
const directory = verify ? null : await mkdtemp(join(tmpdir(), "tutorial-stills-"));
const evidence = [];
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const receipt = new URL("../learning/footbridge-tour.json", import.meta.url);
const browser = await chromium.launch();
try {
  const context = await browser.newContext({reducedMotion:"reduce"});
  const attempted = [];
  await context.route(/^https?:/, route => {
    attempted.push(route.request().method());
    return route.abort();
  });
  const demo = await context.newPage();
  demo.setDefaultTimeout(5000);
  await demo.setViewportSize({width:740, height:622});
  await demo.goto(pathToFileURL(resolve(pageFile)).href);
  const frame = await context.newPage();
  await frame.setViewportSize({width:1280,height:720});
  await frame.setContent(`<!doctype html><html lang="en"><style>
    *{box-sizing:border-box}body{margin:0;background:#143f35;color:#fcfaf0;font-family:system-ui,sans-serif}
    main{display:grid;grid-template-columns:425px 740px;gap:30px;margin:49px 42px}
    header{height:622px;display:flex;flex-direction:column;justify-content:center;position:relative}
    b{font:600 26px Georgia,serif;position:absolute;top:0;left:0}
    small{color:#f3cb7a;font:650 19px system-ui;letter-spacing:2px}
    h1{font:500 51px/1.03 Georgia,serif;margin:16px 0;letter-spacing:-1.5px;text-wrap:balance}
    p{font:25px/1.4 system-ui;margin:4px 22px 0 0;text-wrap:pretty}
    footer{display:flex;position:absolute;bottom:4px;gap:7px}i{width:41px;height:5px;background:#5d8070}
    i.seen{background:#f3cb7a}img{border-radius:15px}
  </style><main><header><b>Synthesis Story Review</b><small></small><h1></h1><p></p><footer></footer></header><img width="740" height="622" alt=""></main></html>`);
  const scenes = await demo.locator("#film-text li").evaluateAll(items => items.map(item =>
    ({title:item.querySelector("strong").textContent, text:item.querySelector("span").textContent})));
  if (scenes.length !== 8) throw new Error("The eight screen actions and captions must agree.");
  let count = 0;
  async function show(locator, highlight, offset=34) {
    await locator.first().waitFor({state:"visible"});
    await locator.first().evaluate((el, top) => window.scrollBy(0, el.getBoundingClientRect().top-top),offset);
    // Compare what the demonstration teaches, without comparing OS font rasterization.
    const target = await highlight.first().evaluate(el => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.left < -1 || rect.right > innerWidth + 1 ||
          rect.top < -1 || rect.top >= innerHeight || rect.bottom > innerHeight + 1) {
        throw new Error("The highlighted step no longer fits the film frame: "+el.tagName+" "+el.id);
      }
      const style = getComputedStyle(el);
      return {tag:el.localName, id:el.id, text:(el.value || el.innerText).replace(/\s+/g," ").trim(),
        color:style.color, size:style.fontSize, weight:style.fontWeight};
    });
    evidence.push({...scenes[count],target});
    if (verify) {count++; return;}
    if (highlight) await highlight.first().evaluate(el => {
      el.dataset.spotlight = "yes";
      el.style.outline = "3px solid #b06b13";
      el.style.outlineOffset = "3px";
    });
    const png = await demo.screenshot({animations:"disabled"});
    if (highlight) await highlight.first().evaluate(el => {
      delete el.dataset.spotlight;
      el.style.removeProperty("outline");
      el.style.removeProperty("outline-offset");
    });
    await frame.evaluate(async ({title,text,index,total,src}) => {
      const img = document.querySelector("img");
      img.src=src;
      await img.decode();
      document.querySelector("small").textContent="0"+(index+1)+"  /  MILL STREET";
      document.querySelector("h1").textContent=title;
      document.querySelector("p").textContent=text;
      const meter=document.querySelector("footer");
      const bar=document.createElement("i");
      meter.replaceChildren(...Array.from({length:total},(_,i) => {
        const node=bar.cloneNode();
        if (i<=index) node.className="seen";
        return node;
      }));
      const paragraph=document.querySelector("p");
      if (paragraph.getBoundingClientRect().bottom>616) throw new Error("Caption is too long.");
    }, {...scenes[count],index:count,total:scenes.length,src:"data:image/png;base64,"+png.toString("base64")});
    await frame.screenshot({path:join(directory,"step"+count+".png")});
    count++;
  }
  const at = selector=>demo.locator(selector);
  await show(at("#short-guide"),at("#example-draft"));
  await show(at("#practice"),at("#practice-start"));
  await at("#practice-start").click();
  await show(at(".reporting-decision"),at(".reporting-follow-up"));
  await at('.quality-row[data-axis="clarity"]').click();
  await show(at("#quality-evidence"),at("#quality-evidence mark"));
  await at(".fact-panel > summary").click();
  const advice=at(".fact-link").filter({hasText:"Leave ten minutes earlier"});
  await advice.click();
  const note=at(".writing-note:visible");
  await show(note, note.getByRole("button",{name:"Adapt",exact:true}));
  await note.getByRole("button",{name:"Adapt",exact:true}).click();
  await note.getByLabel("Your version").fill("Allow ten extra minutes on foot.");
  await show(note.getByLabel("Your version"),note.getByRole("button",{name:"Use my version",exact:true}),180);
  await note.getByRole("button",{name:"Use my version",exact:true}).click();
  if (!(await at("#practice-draft").inputValue()).endsWith("Allow ten extra minutes on foot.")) throw new Error("Edit not applied");
  await show(at("#practice"),at("#practice-draft"));
  await show(at("#feedback"),at("#feedback blockquote"));
  if (attempted.length) throw new Error("Network activity in saved practice.");
  if (!verify) await writeFile(join(directory,"transcript.txt"),scenes.map(({title,text})=>title+"\n"+text).join("\n\n")+"\n");
} finally {
  await browser.close();
}
if (verify) {
  const recorded = JSON.parse(await readFile(receipt,"utf8"));
  const problems = evidence.flatMap((scene,i) =>
    isDeepStrictEqual(scene,recorded.scenes[i]) ? [] : ["scene "+(i+1)+" ("+scene.title+")"]);
  if (recorded.scenes.length!==evidence.length) problems.push("scene count");
  const file = join(dirname(resolve(pageFile)), "footbridge-tour.mp4");
  if (sha(await readFile(file))!==recorded.sha256) problems.push("movie file");
  if (problems.length) throw new Error("Refresh the walkthrough and its receipt. Changed: "+problems.join(", "));
  console.log("The packaged movie, captions and all eight live practice steps agree.");
} else {
  console.log("Screen captures:",directory);
  execFileSync("ffmpeg",["-v","error","-n","-framerate","1/8","-i",join(directory,"step%d.png"),
  "-filter:v","fps=12,format=yuv420p","-c:v","libx264","-crf","16","-preset","medium","-an",
  "-movflags","+faststart",resolve(movieFile)],{stdio:"inherit"});
  const destination = join(dirname(resolve(movieFile)), "footbridge-tour.json");
  const result = {sha256:sha(await readFile(movieFile)), scenes:evidence};
  await writeFile(destination, JSON.stringify(result,null,2)+"\n", {flag:"wx"});
  console.log("Recording evidence:",destination);
}
