import assert from "node:assert/strict";
import test from "node:test";
import {createRequire} from "node:module";
import {runInNewContext} from "node:vm";
import {readArticle} from "../article-review.mjs";
import {reportingPanel, reportingQuestions} from "../article-view.mjs";
import {libraryPractice} from "../library-reading.mjs";
import {notebookDocument} from "../reporting-notebook.mjs";

const {parseHTML} = createRequire(new URL("../article-input/package.json",import.meta.url))("linkedom");
const {original,revision} = libraryPractice();
const saved = ({input,reply}) => readArticle(input,async()=>JSON.stringify(reply));

// Use the real downloaded page, with an isolated clipboard and simulated file picker.
function openFile(html, clipboard) {
  const {document,Event} = parseHTML(html);
  const $ = selector => document.querySelector(selector);
  const script = $("script");
  const policy = $('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
  assert.match(policy,/default-src 'none'/);
  assert.match(policy,/connect-src 'none'/);
  assert.match(policy,/form-action 'none'/);
  assert.ok(policy.includes("script-src 'nonce-" + script.getAttribute("nonce") + "'"));
  assert.equal(document.querySelectorAll("script").length,1);
  const files = [], listeners = {};
  const emit = (node,type) => node.dispatchEvent(new Event(type,{bubbles:true}));
  const edit = (field,text) => { field.value = text; emit(field,"input"); };
  const select = (box,value=true) => { box.checked = value; emit(box,"change"); };
  const window = {addEventListener:(name,listener)=>{ listeners[name]=listener; }};
  runInNewContext(script.textContent,{window,document,navigator:{clipboard},Blob,
    URL:{createObjectURL(blob){ files.push(blob); return "blob:test"; }},setTimeout:()=>{}});
  return {document,$,files,edit,select,listeners};
}

test("a saved library review exports only the requested contact and question", async t => {
  const reading = await saved(original);
  const before = structuredClone(reading);
  const [interview,records] = reportingQuestions(reading.reportingDecision);
  const {document,Event} = parseHTML("<!doctype html><html><body></body></html>");
  const files = [];
  const previous = Object.getOwnPropertyDescriptor(globalThis,"document");
  Object.defineProperty(globalThis,"document",{configurable:true,value:document});
  t.after(() => {
    if (previous) Object.defineProperty(globalThis,"document",previous);
    else delete globalThis.document;
  });
  t.mock.method(URL,"createObjectURL",file => { files.push(file); return "blob:test"; });
  t.mock.method(globalThis,"setTimeout",()=>{});
  const panel = reportingPanel(reading.reportingDecision);
  document.body.append(panel);
  const group = panel.querySelector(".reporting-notebook");
  const select = (n,checked=true) => {
    const input=group.querySelectorAll("input")[n];
    input.checked=checked;
    input.dispatchEvent(new Event("change",{bubbles:true}));
  };
  const save = group.querySelector("button");
  assert.equal(save.disabled,true);
  select(1);
  assert.equal(save.disabled,false);
  save.click();
  assert.equal(files.length,1);
  const html=await files[0].text();
  assert.ok(html.includes(records.prompt.question) && html.includes(records.prompt.who));
  for (const withheld of [interview.prompt.question, interview.prompt.who, records.prompt.impact,
    reading.reportingDecision.why, reading.reportingDecision.evidence.quote, original.input.source.name,
    original.input.draft.split("\n")[0]]) assert.ok(!html.includes(withheld));
  select(0);
  save.click();
  const both=await files[1].text();
  assert.ok(both.indexOf(interview.prompt.question)>=0 && both.indexOf(interview.prompt.question)<both.indexOf(records.prompt.question));
  select(0,false);
  select(1,false);
  assert.equal(save.disabled,true);
  assert.deepEqual(reading,before);
  const revised=reportingPanel((await saved(revision)).reportingDecision);
  assert.equal(revised.querySelectorAll(".reporting-notebook input").length,1);
  assert.equal(revised.querySelector(".reporting-notebook button").disabled,true);
  assert.equal(reportingPanel({action:"Read",passage:{paragraph:1,quote:"Words"}}).querySelector(".reporting-notebook"),null);
});

test("the notebook starts empty, excludes unselected answers and resets changed selections", async () => {
  const {reportingDecision}=await saved(original);
  const prompts=reportingQuestions(reportingDecision).map(item=>item.prompt);
  const clipboard=[];
  const {$,edit,select,listeners,files,document}=openFile(notebookDocument(prompts),{writeText:async text=>clipboard.push(text)});
  const [one,two]=document.querySelectorAll("#list article");
  const field=(sheet,key)=>sheet.querySelector("[data-field="+key+"]");
  const box=(sheet,key)=>sheet.querySelector("[data-share="+key+"]");
  const preview=()=>$("#preview").value;
  assert.equal(preview(),"");
  assert.equal($("#save").disabled,true);
  assert.equal(box(one,"answer").disabled,true);
  edit(field(one,"answer"),"On background. Leave this out.");
  edit(field(two,"edit"),"Keep the distinction between visitors and entries.");
  select(box(one,"question"));
  select(box(two,"edit"));
  assert.ok(preview().includes(prompts[0].question));
  assert.ok(preview().includes(field(two,"edit").value));
  assert.ok(!preview().includes(prompts[1].who));
  assert.ok(!preview().includes("On background"));
  $("#copy").click();
  $("#save").click();
  assert.deepEqual(clipboard,[preview()]);
  assert.equal(await files[0].text(),preview());
  listeners.beforeprint();
  assert.equal($("#paper").textContent,preview());
  select(box(one,"answer"));
  assert.ok(preview().includes("On background"));
  edit(field(one,"answer"),"New wording");
  assert.ok(!box(one,"answer").checked);
  assert.ok(!preview().includes("New wording") && !preview().includes("On background"));
  edit(field(one,"who"),"Someone else");
  assert.ok(!preview().includes(prompts[0].question));
  assert.ok(preview().includes(field(two,"edit").value));
  edit(field(two,"edit"),"   ");
  assert.equal(preview(),"");
  assert.equal($("#save").disabled,true);
  assert.ok(!$("#paper").textContent.includes("On background"));
  $("#add").click();
  assert.equal(document.querySelectorAll("#list article").length,3);
  assert.equal(field($("#list article:last-child"),"who").value,"");
  assert.equal(field(one,"answer").value,"New wording");
  select(box(one,"answer"));
  listeners.pageshow();
  assert.equal(preview(),"");
});

test("a blocked clipboard offers manual copy only for a current selection", async () => {
  let fail;
  const pending = new Promise((_,reject)=>{ fail=reject; });
  const {$,edit,select}=openFile(notebookDocument(),{writeText:()=>pending});
  const preview=$("#preview");
  let selections=0;
  preview.select=()=>{selections++;};
  const note=$('#list [data-field="answer"]');
  const check=$('#list [data-share="answer"]');
  edit(note,"Ask about entry times.");
  select(check);
  $("#copy").click();
  edit(note,"Do not share this note.");
  fail(new Error("Clipboard denied"));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(selections,0);
  assert.equal(preview.value,"");
  assert.match($("#status").textContent,/Select it again/);
  edit(note,"Checked the closing time.");
  select(check);
  $("#copy").click();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(selections,1);
  assert.match($("#status").textContent,/Copy command/);
  assert.equal(preview.value,"Reporting note\nChecked the closing time.");
});

test("names and questions remain literal and cannot create active elements", () => {
  const who='Desk & "friends" <notes>';
  const question='What about </textarea><img src="example"><script>no()</script>?';
  const content=notebookDocument([{who,question,impact:"Never include this."}]);
  const {document}=parseHTML(content);
  assert.equal(document.querySelectorAll("script").length,1);
  assert.equal(document.querySelectorAll("img,iframe,form,link,object,embed,[src],[href],[onclick]").length,0);
  assert.ok(!content.includes("Never include this."));
  assert.ok(content.includes("&lt;/textarea&gt;&lt;img"));
  assert.equal(document.querySelector('[data-field="who"]').value,who);
  assert.equal(parseHTML(notebookDocument()).document.querySelectorAll("#list article").length,1);
});
