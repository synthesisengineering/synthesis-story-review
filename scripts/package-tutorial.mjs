// Export an offline learning kit from this checkout. Never contact the live site.
// The display copy of the editor uses the actual tour, with the submission module omitted.
import {chromium} from "../tests/browser/node_modules/playwright-core/index.mjs";
import {execFileSync} from "node:child_process";
import {copyFile, mkdir, mkdtemp, readFile, writeFile} from "node:fs/promises";
import {resolve, join} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath, pathToFileURL} from "node:url";
import {footbridge} from "../footbridge-reading.mjs";

const root=fileURLToPath(new URL("../",import.meta.url));
if (![3,4].includes(process.argv.length)) throw new Error("Choose a new directory for the kit and optionally a staged public site.");
const destination=resolve(process.argv[2]);
const directory=process.argv[3] ? null : await mkdtemp(join(tmpdir(),"story-review-pages-"));
const files=["tutorial.html","index.html","article-example.html","quality-profile.html","faq.html","about.html","compare.html"];
const assets=["footbridge-tour.mp4","LICENSE"];
if (directory) execFileSync("python3",["-B","-c", 'from pathlib import Path; from scripts.prepare_pages import prepare; import sys; prepare(Path(sys.argv[1]),"00000000-0000-0000-0000-000000000000","1","practice")',directory],{cwd:root});
const source=directory ? join(directory,"public") : resolve(process.argv[3]);
await mkdir(destination);
for (const file of assets) await copyFile(join(source,file),join(destination,file));
const tour=await readFile(join(root,"editor-tour.mjs"),"utf8");
const icons=Object.fromEntries(await Promise.all([
  ["story-review-small.svg","image/svg+xml"],["story-review-touch.png","image/png"]
].map(async ([name,mime])=>[name,"data:"+mime+";base64,"+(await readFile(join(source,name))).toString("base64")])));
const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1200,height:900}});
  const attempts=[];
  await page.route(/^https?:/,r=>{ attempts.push(r.request().method()); return r.abort(); });
  for(const file of files) {
    const html=await readFile(join(source,file),"utf8");
    const offline=await page.evaluate(({html,file,files,assets,tour,sample,icons})=>{
      const doc=new DOMParser().parseFromString(html,"text/html");
      const find = selector=>{
        const el=doc.querySelector(selector);
        if (!el) throw new Error(file+" is missing "+selector);
        return el;
      };
      const rule=doc.createElement("meta");
      rule.httpEquiv="Content-Security-Policy";
      rule.content="default-src 'none'; media-src 'self' file:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'";
      find("head").prepend(rule);
      for (const link of doc.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]')) {
        const url=icons[link.getAttribute("href")];
        if (!url) throw new Error("Unrecognized offline icon");
        link.setAttribute("href",url);
      }
      find(".editor-identity").textContent="Offline practice · Saved examples only · No live submissions";
      if (file==="index.html") {
        doc.querySelectorAll("script").forEach(tag=>tag.remove());
        const panel=find("#tour");
        find("main").replaceChildren(panel);
        find("#allowance-summary").textContent="Practice with the fictional footbridge story. This offline copy cannot send a draft.";
        find("#link-recovery").remove();
        find("#import-preview").remove();
        find("#turnstile-widget").remove();
        find("#add-reporting-record").remove();
        find("#question-entry").hidden=false;
        find("#content").textContent=sample.draft;
        find("#source-name").setAttribute("value",sample.source.name);
        find("#source-text").textContent=sample.source.text;
        find("#writer-question").setAttribute("value","Will parents know which crossing closes?");
        find("#reader-assignment").textContent="Parents walking to school for the first time.";
        find("#analyze-button").disabled=true;
        find("#provider-disclosure").textContent="Offline exercise. In the live editor this line identifies who will receive your work.";
        const back=doc.createElement("a");
        back.href="tutorial.html#practice";
        back.textContent="Open the saved footbridge review";
        panel.append(back);
        const script=doc.createElement("script");
        script.type="module";
        script.textContent=tour+"\nsetupTour();";
        find("body").append(script);
        doc.querySelector("footer")?.remove();
      }
      for(const a of doc.querySelectorAll("a[href]")) {
        const raw=a.getAttribute("href");
        const path=raw.split("#")[0];
        if(!path || /^[a-z]+:/i.test(path) || files.includes(path) || assets.includes(path))continue;
        a.href=new URL(raw,"https://storyreview.synthesiswork.org/").href;
        a.append(" (online)");
      }
      for(const link of doc.querySelectorAll('a[href="index.html"]')){
        if(link.textContent.trim()==="Review a draft" || link.textContent.trim()==="Review your own draft") {
          link.href="index.html#tour";
          link.textContent="Editor tour";
          link.target="_blank";
          link.rel="noopener";
        }
      }
      return "<!doctype html>\n"+doc.documentElement.outerHTML;
    },{html,file,files,assets,tour,sample:footbridge.input,icons});
    await writeFile(join(destination,file),offline);
  }
  await page.goto(pathToFileURL(join(destination,"tutorial.html")).href);
  await page.evaluate(()=>{ window.print=()=>{}; });
  await page.locator("#print-card").click({timeout:6000});
  await page.pdf({path:join(destination,"worksheet.pdf"),format:"Letter",printBackground:true,
    margin:{top:".58in",bottom:".55in",left:".66in",right:".66in"},tagged:true});
  if (attempts.length) throw new Error("Unexpected network activity during packaging.");
} finally {
  await browser.close();
}
await writeFile(join(destination,"start-here.txt"),"Open tutorial.html in a browser. The two stories, walkthrough, short film, worksheet and guided editor use this folder. Other sites require an internet connection. This kit cannot submit a review. Open worksheet.pdf for a paper copy.\n");
console.log("Open",join(destination,"tutorial.html"));
