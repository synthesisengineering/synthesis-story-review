import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {chromium, webkit} from "playwright-core";

const source = fileURLToPath(new URL("../../", import.meta.url));
const root = process.env.TUTORIAL_ROOT || source;
const read = (dir, file) => readFile(join(dir, file), "utf8");

// Read the actual pages, including controls that appear only for certain installations.
// This is an inventory check. The interaction tests exercise the running editor.
function inspect({editor, compare, tutorial, guide, front, articles}) {
  const parse = html => new DOMParser().parseFromString(html, "text/html");
  const pages = {"index.html":parse(editor), "compare.html":parse(compare), "tutorial.html":parse(tutorial),
    "article-example.html":parse(articles)};
  const course = pages["tutorial.html"];
  const errors = [];
  const inventory = new Map();
  const clean = text => text.replace(/\s+/g," ").trim();
  function label(control) {
    const associated = control.labels?.[0];
    if (!associated) return clean(control.textContent);
    const copy = associated.cloneNode(true);
    copy.querySelectorAll("input, textarea, select, small").forEach(node=>node.remove());
    return clean(copy.textContent).replace(/ \(optional\)$/,"");
  }
  for (const file of ["index.html","compare.html"]) {
    const prefix = file==="index.html" ? "" : "compare:";
    for (const control of pages[file].querySelectorAll('main :is(button,input:not([type="hidden"]),select,textarea,[role="button"])')) {
      const id = control.id || (control.type==="radio" ? control.name+"="+control.value :
        control.hasAttribute("data-remove-origin") ? "remove-origin" : "");
      if (!id) errors.push(file+" needs a stable ID and a lesson for "+control.outerHTML.slice(0,90));
      const key = prefix + id;
      if (inventory.has(key)) errors.push("Duplicate control "+key);
      inventory.set(key, label(control));
    }
  }
  const editorPage = pages["index.html"];
  for (const [key,selector] of [["reporting-link",'a[href="#source-name"]'],["options","#review-settings > summary"]]) {
    const link = editorPage.querySelector(selector);
    if (!link) errors.push("Missing editor step "+key);
    else inventory.set(key,clean(link.textContent));
  }
  const linked = new Set();
  for (const [file,contents] of [["learning/README.md",guide],["README.md",front]]) {
    for (const match of contents.matchAll(/\]\(https:\/\/storyreview\.synthesiswork\.org\/([^)\s]*)\)/g)) {
      const [path,anchor] = match[1].split("#");
      const page = path || "index.html";
      if (pages[page] && anchor && !pages[page].getElementById(anchor)) errors.push(file+" has a broken lesson link "+match[1]);
      if (page==="tutorial.html" && anchor && file==="learning/README.md") linked.add(anchor);
    }
  }
  const taught = new Set();
  for (const lesson of course.querySelectorAll("[data-teaches]")) {
    if (!lesson.id || !linked.has(lesson.id)) errors.push("Link #"+lesson.id+" from learning/README.md.");
    for (const key of lesson.dataset.teaches.trim().split(/\s+/)) {
      if (!inventory.has(key)) errors.push("Retired or missing control "+key+" in #"+lesson.id);
      if (taught.has(key)) errors.push("Two primary lessons for "+key);
      taught.add(key);
    }
  }
  for (const key of inventory.keys()) if (!taught.has(key)) errors.push("Teach new control "+key+" and link its lesson from the guide.");
  for (const mention of course.querySelectorAll("[data-control]")) {
    const key = mention.dataset.control;
    const actual = inventory.get(key);
    if (!actual || clean(mention.textContent)!==actual) errors.push("Update "+key+" in tutorial.html. Editor label is "+actual);
    if (actual && mention.hasAttribute("data-guide") && !guide.includes("**"+actual+"**"))
      errors.push("Update "+key+" in learning/README.md. Editor label is "+actual);
  }
  for (const key of ["content","article-genre","analyze-button","reporting-link","tour-start","add-reporting-record","reader-assignment","options","compare:compare-text"]) {
    if (!course.querySelector('[data-control="'+key+'"]')) errors.push("Missing label check for "+key);
  }
  return errors;
}

test("The journalist guide follows the editor, including new and conditional controls", async t => {
  const files = {
    editor:await read(root,"index.html"), compare:await read(root,"compare.html"),
    tutorial:await read(root,"tutorial.html"), articles:await read(root,"article-example.html"),
    guide:await read(source,"learning/README.md"), front:await read(source,"README.md")
  };
  const browser=await (process.env.STORY_REVIEW_TEST_BROWSER==="webkit" ? webkit : chromium).launch();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.route("**/*", r=>r.abort());
  const check = changes => page.evaluate(inspect,{...files,...changes});
  assert.deepEqual(await check({}),[]);
  // The same candidate with one defect at a time must fail for the right reason.
  for (const [change,reason] of [
    [{editor:files.editor.replace("</main>",'<button id="new-action">Try another task</button></main>')},/Teach new control new-action/],
    [{editor:files.editor.replace(">Add reporting</a>",">Supply documents</a>")},/Editor label is Supply documents/],
    [{editor:files.editor.replace('id="retry-import"','id="try-the-link"')},/Retired or missing control retry-import/],
    [{guide:files.guide.replace("tutorial.html#desk-card","tutorial.html#gone")},/broken lesson link tutorial.html#gone/],
    [{guide:files.guide.replaceAll("**Your draft**","**Old draft field**")},/Update content in learning/]
  ]) assert.match((await check(change)).join("\n"),reason);
});
