// Fictional, deterministic practice. The separate saved review uses its original draft.
const decisions = [
  {
    title: "Which opening would you run?",
    answers: [
      ["Walking across Mill Street on Tuesday morning?", "A conversational opening, but someone crossing at street level could read this as a warning for them. Which crossing closes?"],
      ["The Mill Street footbridge will close Tuesday from 7 a.m. to noon.", "This tells a parent immediately whether the closure affects the walk. The first sentence of the notice gives you the crossing and the hours."]
    ]
  },
  {
    title: "Would you keep “signed”?",
    answers: [
      ["Take the signed route along Dock Street.", "A parent can look for signs on the way. The second sentence of the notice supports that detail."],
      ["Take the route along Dock Street.", "Shorter, but a walker loses the clue that signs mark the way. A single word can save a reader a wrong turn."]
    ]
  },
  {
    title: "What would you tell a parent about time?",
    answers: [
      ["Leave ten minutes earlier than usual.", "That’s practical advice for a family trying to reach school at the usual time. It’s the writer’s advice. The notice only estimates extra walking time."],
      ["Allow ten extra minutes on foot.", "This stays close to the record and lets the family decide when to leave. A parent trying to make the bell may prefer the more direct advice."]
    ]
  }
];

function initChoices(section) {
  const heading = section.querySelector("#choice-title");
  const list = section.querySelector("#choice-list");
  const result = section.querySelector("#choice-result");
  const next = section.querySelector("[data-next]");
  const back = section.querySelector("[data-back]");
  const selections = [];
  let page = 0;

  function answer(index) {
    selections[page] = index;
    Array.from(list.children).forEach((node, i) => node.setAttribute("aria-pressed", String(i === index)));
    result.textContent = decisions[page].answers[index][1];
    next.disabled = false;
    section.querySelector("progress").value = selections.length;
  }

  // The opening carries the timing only when the writer chooses to put it there.
  function showResult() {
    const parts = decisions.map((item, index) => item.answers[selections[index]][0]);
    if (selections[0] === 0) {
      parts[1] = selections[1] === 0 ? "Between 7 a.m. and noon, take the signed route along Dock Street." :
        "Between 7 a.m. and noon, take the route along Dock Street.";
    }
    const copy = document.createElement("blockquote");
    copy.className = "course-quote";
    copy.textContent = [parts[0], parts[1], "It's step-free.", parts[2]].join(" ");
    const note = document.createElement("p");
    note.textContent = (selections[0] === 0 ? "Check whether your lead names the crossing. " : "") +
      (selections[1] === 1 ? "Would a sign help someone find the detour? " : "") +
      "One question remains. Where does a walker coming from each side join the detour? The notice doesn’t say. Ask public works.";
    const link = document.createElement("a");
    link.href = "#practice";
    link.className = "action";
    link.textContent = "Use the editor on the original";
    list.append(copy, note, link);
  }

  function render(moveFocus) {
    const task = decisions[page];
    result.textContent = "";
    list.replaceChildren();
    back.hidden = page === 0;
    next.hidden = !task;
    next.disabled = true;
    section.querySelector("#step-count").textContent = task ? "Decision " + (page + 1) + " of 3" : "Three decisions made";
    section.querySelector("progress").value = selections.length;
    heading.textContent = task ? task.title : "Your edit";
    if (task) {
      next.textContent = page === decisions.length - 1 ? "Read my edit" : "Next decision";
      task.answers.forEach(([text], index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.pick = String(index);
        button.setAttribute("aria-pressed", "false");
        button.textContent = text;
        button.addEventListener("click", () => answer(index));
        list.append(button);
      });
      if (selections[page] !== undefined) answer(selections[page]);
    } else showResult();
    if (moveFocus) heading.focus();
  }

  back.addEventListener("click", () => { page--; render(true); });
  next.addEventListener("click", () => { page++; render(true); });
  section.querySelector("[data-restart]").addEventListener("click", () => {
    page = 0;
    selections.length = 0;
    render(true);
  });
  render(false);
  section.hidden = false;
  document.querySelector("#quick-lesson").hidden = true;
}

function initWorksheet(card) {
  const notes = [...card.querySelectorAll("[data-note]")];
  // When someone has written notes, a reference link must not replace the worksheet.
  document.addEventListener("click", event => {
    const link = event.target.closest?.("a[href]");
    if (!link || link.target || link.hasAttribute("download") || link.getAttribute("href").startsWith("#")) return;
    if (notes.some(field => field.value.trim())) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  });
  const undo = card.querySelector("#undo-clear");
  const status = card.querySelector("#card-status");
  const clear = card.querySelector("#clear-card");
  const download = card.querySelector("#download-card");
  let previous;
  const printable = notes.map(field => {
    const text = document.createElement("span");
    text.className = "paper-answer";
    field.after(text);
    return text;
  });
  function update(message) {
    notes.forEach((field, i) => { printable[i].textContent = field.value; });
    undo.hidden = !previous;
    clear.disabled = download.disabled = notes.every(field => !field.value.trim());
    status.textContent = message;
  }
  card.addEventListener("input", () => { previous = undefined; update(""); });
  window.addEventListener("pageshow", () => update(""));
  clear.addEventListener("click", () => {
    previous = notes.map(field => field.value);
    notes.forEach(field => { field.value = ""; });
    update("Notes cleared. Undo before you start typing again.");
    undo.focus();
  });
  undo.addEventListener("click", () => {
    if (!previous) return;
    notes.forEach((field, i) => { field.value = previous[i]; });
    previous = undefined;
    update("Notes restored.");
    notes[0].focus();
  });
  download.addEventListener("click", () => {
    const content = ["Synthesis Story Review", ...notes.map(n => n.dataset.note + "\n" + n.value)].join("\n\n");
    const url = URL.createObjectURL(new Blob([content], {type:"text/plain;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "story-review-notes.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    update("Check your downloads for a text copy of your notes.");
  });
  card.querySelector("#print-card").addEventListener("click", () => {
    update("");
    document.body.classList.add("printing-card");
    window.print();
  });
  window.addEventListener("afterprint", () => document.body.classList.remove("printing-card"));
  card.querySelector("#desk-tools").hidden = false;
  card.classList.add("interactive-card");
  update("");
}

export function startLessons() {
  const section = document.querySelector("#choice-lesson");
  if (!section) return;
  initChoices(section);
  initWorksheet(document.querySelector("#desk-card"));
  const film = document.querySelector("#film");
  function syncFilm() {
    // Native controls can load their own artwork even inside closed details.
    const template = film.querySelector("#film-player");
    if (film.open && template) template.replaceWith(template.content.cloneNode(true));
    if (!film.open) film.querySelector("video")?.pause();
  }
  film.addEventListener("toggle", syncFilm);
  function linkedTask() {
    const item = document.getElementById(location.hash.slice(1));
    if (item?.matches(".task-index details, #film")) item.open = true;
    if (item === film) syncFilm();
  }
  linkedTask();
  window.addEventListener("hashchange", linkedTask);
}
