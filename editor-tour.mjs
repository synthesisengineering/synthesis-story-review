// A reader can explore a real draft without the tour editing fields or activating a review.
const stops = [
  ["content", "Start with a copy", "Paste your text here. A public link lets you preview an article. Check that the ending is there. With text in place you can ask one question, such as “What would a parent still need to know?”"],
  ["writer-question", "Ask about one decision", "This field appears after you add text. Try asking which words promise more than your reporting shows. You can leave it blank."],
  ["source-text", "Check the reporting", "Name a record and paste the lines that bear on the claim. Include dates and qualifications. Use a separate record for each source. You can review writing alone, too."],
  ["reader-assignment", "Describe a reader", "For example, a parent walking to school from the west bank for the first time. Say what they know and what they need to do."],
  ["provider-disclosure", "See who receives it", "The named AI service receives the draft and any question, audience note and reporting you attach. Review options shows any alternatives available here."],
  ["analyze-button", "Make the call", "Finishing this tour sends nothing. When the review button is ready, check the destination and decide whether to send your work. Start with one quoted passage. Would the suggestion help your reader?"]
];

export function setupTour() {
  const start = document.getElementById("tour-start");
  const box = document.getElementById("tour-box");
  if (!start || !box) return;
  const previous = box.querySelector("#tour-back");
  const next = box.querySelector("#tour-next");
  let current;
  let target;
  const visible = () => stops.filter(([id]) => document.getElementById(id)?.getClientRects().length);

  function clearTarget() {
    target?.classList.remove("tour-target");
    target = undefined;
  }
  function finish() {
    clearTarget();
    box.hidden = true;
    start.setAttribute("aria-expanded", "false");
    start.focus();
    if (location.hash === "#tour") {
      try { history.replaceState(history.state, "", location.pathname + location.search); }
      catch { /* Local previews may restrict the history API. */ }
    }
  }
  function show(stop) {
    if (!stop) return finish();
    clearTarget();
    current = stop;
    const path = visible();
    const position = path.indexOf(current);
    const [id, title, guidance] = current;
    target = document.getElementById(id);
    target.classList.add("tour-target");
    box.querySelector("#tour-count").textContent = "Editor tour · " + (position + 1) + " of " + path.length;
    box.querySelector("#tour-title").textContent = title;
    box.querySelector("#tour-help").textContent = guidance;
    previous.disabled = position === 0;
    next.textContent = position === path.length - 1 ? "Finish tour" : "Next";
    const anchor = target.closest(".draft-actions, #reporting-records, #question-entry, .assignment-entry") || target;
    anchor.before(box);
    box.hidden = false;
    start.setAttribute("aria-expanded", "true");
    box.focus({preventScroll:true});
    box.scrollIntoView({block:"start",behavior:"instant"});
  }
  function move(direction) {
    const order = visible();
    const index = order.indexOf(current);
    if (index !== -1) return show(order[index + direction]);
    // A field can disappear after the writer clears the article or changes a link.
    const other = direction > 0 ? order : order.reverse();
    show(other.find(item => direction * (stops.indexOf(item) - stops.indexOf(current)) > 0));
  }
  function openTour() {
    if (box.hidden) show(visible()[0]);
    else finish();
  }
  start.hidden = false;
  start.addEventListener("click", openTour);
  next.addEventListener("click", () => move(1));
  previous.addEventListener("click", () => move(-1));
  box.querySelector("#tour-close").addEventListener("click", finish);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !box.hidden && !event.defaultPrevented) finish();
  });
  function linkedTour() {
    if (location.hash === "#tour" && box.hidden) openTour();
  }
  window.addEventListener("hashchange", linkedTour);
  linkedTour();
}
