// The exported page runs on its own. Only the chosen contact and question
// reach the template. A reply never becomes part of the review or the post.
const escapeText = value => value.replaceAll("&","&amp;").replaceAll("<","&lt;")
  .replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");

const styles = `
*{box-sizing:border-box}
:root{color-scheme:light;--ink:#1a302a;--green:#15573f;--pale:#e7f1ea;--line:#d1d9d2;--muted:#4a6157}
body{margin:0;background:#f6f6f1;color:var(--ink);font:1rem/1.48 system-ui,sans-serif}
main{max-width:70rem;margin:auto;padding:clamp(1rem,4vw,3.4rem)}
header{border-top:4px solid var(--green);padding-top:1rem}
.brand,.bar,.actions{display:flex;align-items:center;justify-content:space-between;gap:.65rem;flex-wrap:wrap}
.brand{font:700 1.05rem Georgia,serif}
.brand span{font:600 .78rem system-ui;color:var(--green);background:var(--pale);padding:.4rem .75rem;border-radius:2rem}
h1,h2{font-family:Georgia,serif;letter-spacing:-.03em;text-wrap:balance;line-height:1.09}
h1{font-size:clamp(2.25rem,6vw,4rem);margin:1.35rem 0 .5rem}
h2{font-size:1.55rem;margin:0}
p{margin:.4rem 0;max-width:70ch}
.intro{font-size:1.08rem;max-width:65ch}
.layout{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(18rem,1fr);gap:1.25rem;align-items:start;margin-top:1.65rem}
article,aside{background:white;border:1px solid var(--line);border-radius:12px;padding:clamp(.9rem,2.5vw,1.5rem);min-width:0}
article+article,aside .actions,#add{margin-top:1rem}
.number{color:var(--green);font-weight:650;font-size:.87rem;font-variant-numeric:tabular-nums}
label{display:block;font-weight:620;font-size:.95rem;margin-top:1.05rem}
textarea,input[type=text]{display:block;width:100%;margin:.34rem 0 0;background:#fff;color:inherit;font:400 1rem/1.45 system-ui,sans-serif;padding:.62rem .72rem;border:1px solid #889e93;border-radius:5px;resize:vertical}
textarea{min-height:4.5rem;overflow-wrap:anywhere}
textarea.question{background:#f6faf7;border-color:#adbfaf;font:1.18rem/1.38 Georgia,serif}
textarea::placeholder,input::placeholder{color:#586e64}
aside{position:sticky;top:1rem;border-top:4px solid var(--green)}
aside p,footer,small{color:var(--muted);font-size:.9rem;font-weight:400}
fieldset{border:0;border-top:1px solid var(--line);margin:1rem 0 0;padding:.5rem 0 0;min-width:0}
legend{font-weight:600;padding:0 .6rem 0 0;font-size:.92rem}
fieldset label{display:flex;align-items:center;gap:.58rem;min-height:2.75rem;margin:0;font-weight:450;cursor:pointer}
input[type=checkbox]{width:1.16rem;height:1.16rem;margin:0;accent-color:var(--green);flex:none}
:focus-visible{outline:3px solid #a55108;outline-offset:3px}
button{min-height:2.8rem;background:white;color:var(--green);font:650 .92rem system-ui;padding:.6rem .88rem;border:1px solid var(--green);border-radius:6px;cursor:pointer}
button.primary{background:var(--green);color:white}
button:hover:not(:disabled){box-shadow:0 0 0 2px var(--green)}
button:disabled{opacity:.53;cursor:default}
.actions{justify-content:flex-start}
#preview{background:#f8faf8;min-height:10rem;max-height:44vh;white-space:pre-wrap}
#status{color:var(--green);font-weight:550;overflow-wrap:anywhere}
#status:empty{margin:0}
#paper{display:none}
footer{margin-top:1.75rem;padding-top:.8rem;border-top:1px solid var(--line)}
[hidden]{display:none!important}
@media(max-width:49rem){.layout{grid-template-columns:minmax(0,1fr)}aside{position:static}#preview{max-height:none}}
@media(max-height:38rem){aside{position:static}}
@media print{body{background:white}main{display:none}#paper{display:block;white-space:pre-wrap;font:12pt/1.55 Georgia,serif;overflow-wrap:anywhere}}
`;

// A fixed script, with no interpolated user content. Changing the question
// or contact invalidates all selections that depended on its context.
const behavior = String.raw`
"use strict";
const byId = id => document.getElementById(id);
const list = byId("list");
const preview = byId("preview");
const status = byId("status");
const paper = byId("paper");
const sheets = () => Array.from(list.querySelectorAll("article"));
const output = () => sheets().map(sheet => {
  const field = key => sheet.querySelector("[data-field=" + key + "]").value.trim();
  const include = key => sheet.querySelector("[data-share=" + key + "]").checked;
  const lines = [];
  if (include("question") && field("question")) {
    if (field("who")) lines.push("Ask " + field("who"));
    lines.push(field("question"));
  }
  if (include("answer") && field("answer")) lines.push("Reporting note\n" + field("answer"));
  if (include("edit") && field("edit")) lines.push("Story decision\n" + field("edit"));
  return lines.join("\n\n");
}).filter(Boolean).join("\n\n—\n\n");
let generation = 0;
function refresh(message = "") {
  generation++;
  for (const sheet of sheets()) {
    for (const box of sheet.querySelectorAll("[data-share]")) {
      const field = sheet.querySelector("[data-field=" + box.dataset.share + "]");
      box.disabled = !field.value.trim();
      if (box.disabled) box.checked = false;
    }
  }
  preview.value = output();
  paper.textContent = preview.value || "No notes selected for printing.";
  for (const control of document.querySelectorAll("[data-output]")) control.disabled = !preview.value;
  status.textContent = message;
}
function resize(text) {
  if (text.tagName !== "TEXTAREA") return;
  text.style.height = "auto";
  if (text.scrollHeight) text.style.height = Math.min(420,text.scrollHeight + 4) + "px";
}
function clearChoices(sheet, key) {
  let changed = false;
  for (const box of sheet.querySelectorAll("[data-share]")) {
    if (key === "who" || key === "question" || key === box.dataset.share) {
      changed = changed || box.checked;
      box.checked = false;
    }
  }
  return changed;
}
list.addEventListener("input", event => {
  const field = event.target;
  if (!field.dataset.field) return;
  const changed = clearChoices(field.closest("article"),field.dataset.field);
  resize(field);
  refresh(changed ? "You changed a selected note or its context. Select it again to include it." : "");
});
list.addEventListener("change", event => {
  if (event.target.dataset.share) refresh();
});
byId("add").addEventListener("click", () => {
  const sheet = byId("blank").content.firstElementChild.cloneNode(true);
  sheet.querySelector("h2").textContent = "Question " + (sheets().length + 1);
  list.append(sheet);
  refresh();
  sheet.querySelector("input").focus();
});
byId("copy").addEventListener("click", async () => {
  const current = generation;
  const text = output();
  if (!text || text !== preview.value) { refresh(); return; }
  try {
    await navigator.clipboard.writeText(text);
    if (current === generation) status.textContent = "Selection copied.";
  } catch {
    if (current !== generation) return;
    preview.focus();
    preview.select();
    status.textContent = "Use your browser’s Copy command on the selected text.";
  }
});
byId("save").addEventListener("click", () => {
  const text = output();
  if (!text || text !== preview.value) { refresh(); return; }
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
  link.href = url;
  link.download = "selected-reporting-notes.txt";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url),30000);
  status.textContent = "Check your downloads for the selected notes.";
});
byId("print").addEventListener("click", () => window.print());
window.addEventListener("beforeprint", () => { refresh(); });
window.addEventListener("pageshow", () => {
  for (const sheet of sheets()) clearChoices(sheet,"who");
  refresh();
});
for (const button of document.querySelectorAll("[data-action]")) button.hidden = false;
for (const section of document.querySelectorAll("[data-interactive]")) section.hidden = false;
for (const field of list.querySelectorAll("textarea")) resize(field);
refresh();
`;

function sheet(index, who, question) {
  return `<article>
  <div class="bar"><h2>Question ${index}</h2><span class="number">Reporting</span></div>
  <label>Who to ask<input type="text" data-field="who" autocomplete="off" value="${escapeText(who)}" placeholder="Person or records office"></label>
  <label>What to ask<textarea data-field="question" class="question" rows="2" autocomplete="off" placeholder="Write an open question.">${escapeText(question)}</textarea></label>
  <label>What you learned<textarea data-field="answer" rows="3" autocomplete="off" placeholder="What did the source say or the record show?"></textarea></label>
  <label>What changes in the story?<textarea data-field="edit" rows="2" autocomplete="off" placeholder="Keep a passage, revise it or check another source."></textarea></label>
  <fieldset data-interactive hidden>
    <legend>Include in the preview</legend>
    <label><input type="checkbox" autocomplete="off" data-share="question">Contact and question</label>
    <label><input type="checkbox" autocomplete="off" data-share="answer">Reporting note</label>
    <label><input type="checkbox" autocomplete="off" data-share="edit">Story decision</label>
  </fieldset>
</article>`;
}

/** Export a new blank or pre-populated worksheet, never a review object. */
export function notebookDocument(questions = []) {
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,"0")).join("");
  const rows = questions.map(({who,question},i) => sheet(i+1,who,question)).join("\n");
  const close = name => "</" + name + ">";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; connect-src 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Reporting notebook · Synthesis Story Review</title>
<style nonce="${nonce}">${styles}${close("style")}
</head>
<body spellcheck="false">
<main>
<header>
  <div class="brand">Synthesis Story Review <span>Offline</span></div>
  <h1>Reporting notebook</h1>
  <p class="intro">Use a question as a starting point. Record what you learned and decide what belongs in the story. Only the parts you select appear in the preview.</p>
  <p><strong>Save what you need before closing.</strong> This page sends nothing and doesn’t save as you type. Keep downloads and clipboard copies in a place your newsroom permits.</p>
</header>
<noscript><p>Open this file in a browser with JavaScript to save selected notes. You can also copy text directly from each field.</p></noscript>
<div class="layout">
  <div><div id="list">${rows || sheet(1,"","")}</div>
    <button type="button" id="add" data-action hidden>+ Add a question</button>
  </div>
  <aside data-interactive hidden aria-label="Selected notes">
    <h2>Preview</h2>
    <p>Check every word before sharing. Copying, downloading and printing use only this selection.</p>
    <label>Selected text<textarea id="preview" readonly rows="8" placeholder="Select a question, reporting note or story decision."></textarea></label>
    <div class="actions">
      <button type="button" class="primary" id="copy" data-output disabled>Copy selection</button>
      <button type="button" id="save" data-output disabled>Save text</button>
      <button type="button" id="print" data-output disabled>Print</button>
    </div>
    <p id="status" role="status"></p>
  </aside>
</div>
<footer>Reopening this file starts with the original questions. The notebook never changes your draft or its ratings.</footer>
</main>
<template id="blank">${sheet(1,"","")}</template>
<div id="paper">No notes selected for printing.</div>
<script nonce="${nonce}">${behavior}${close("script")}
</body>
</html>\n`;
}
