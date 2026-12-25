import test from "node:test";
import assert from "node:assert/strict";
import {libraryTrial} from "../../library-reading.mjs";
import {localFixture,origin} from "./provenance-fixture.mjs";

test("a reporter chooses separate evidence; empty, human and model declarations leave the actual editorial request and five ratings identical",async t=>{
  const {visit,modelInputs,issuerInputs}=await localFixture(t,{STORY_REVIEW_INVOLVEMENT_PROFILE:"/example/missing-private-reference.json"});
  const {page,requests}=await visit();
  const article=libraryTrial.input.draft;
  const ratings=[];
  for(const label of [null,"human-drafted","model-drafted"]) {
    await page.goto(origin+"/");
    assert.equal(await page.getByRole("link",{name:"Check how a draft was made"}).isVisible(),true);
    if(label) {
      const firstCount=requests.length;
      await page.getByRole("link",{name:"Check how a draft was made"}).click();
      await page.locator("#p-mistral-policy").getByText(/no Mistral/).waitFor({state:"attached"});
      await page.getByRole("button",{name:"Record declaration in this tab"}).click();
      assert.match(await page.locator("#p-status").innerText(),/Enter the exact words/);
      await page.getByLabel("Exact words to check").fill(article);
      await page.getByLabel("Writer’s account",{exact:true}).selectOption(label);
      await page.getByRole("button",{name:"Record declaration in this tab"}).click();
      assert.match(await page.locator("#p-results").innerText(),/Reported by Writer/);
      await page.getByText("Compare the writing with a reference group",{exact:true}).click();
      await page.getByRole("button",{name:"Run local comparison"}).click();
      assert.equal(await page.locator("#p-results article").count(),2);
      assert.match(await page.locator("#p-results").innerText(),/Unavailable/);
      assert.doesNotMatch(await page.locator("#p-results").innerText(),/\d+\/100/);
      assert.ok(!requests.slice(firstCount).some(r=>r.body));
      await page.getByRole("link",{name:"Return to the writing review"}).click();
    }
    const normalStart=requests.length;
    await page.getByRole("textbox",{name:"Your draft",exact:true}).fill(article);
    await page.getByLabel("Name of the record").fill(libraryTrial.input.source.name);
    await page.getByLabel("Passage from the record").fill(libraryTrial.input.source.text);
    await page.getByRole("button",{name:"Review my draft",exact:true}).click();
    await page.locator(".review-check h4").waitFor();
    const scores=await page.locator(".component-scores button[data-axis]").allTextContents();
    assert.equal(scores.length,5);ratings.push(scores);
    const posts=requests.slice(normalStart).filter(r=>r.method==="POST");
    assert.deepEqual(posts.map(r=>r.path),["/api/review"]);
    assert.ok(!requests.slice(normalStart).some(r=>r.path.includes("provenance")||r.path.includes("involvement")));
    assert.deepEqual(JSON.parse(posts[0].body.toString()).draft,article);
    assert.equal(issuerInputs.length,0);
  }
  assert.deepEqual(ratings,[ratings[0],ratings[0],ratings[0]]);
  assert.equal(modelInputs.length,3);assert.deepEqual(modelInputs,[modelInputs[0],modelInputs[0],modelInputs[0]]);
  await page.goto(origin+"/provenance.html");
  assert.equal(await page.getByLabel("Exact words to check").inputValue(),"");
  assert.equal(await page.locator("#p-results article").count(),0);
});

test("a reporter can type during startup without losing or queuing a review click",async t=>{
  const {visit,modelInputs}=await localFixture(t);
  const {page,requests}=await visit();
  const {draft,source}=libraryTrial.input;
  await page.goto(origin+"/provenance.html");

  // The return link can reveal the HTML while the editor module is still in flight.
  let resume;
  const pending=new Promise(resolve=>{resume=resolve;});
  await page.route("**/app.js",async route=>{await pending;await route.fallback();});
  const review=page.getByRole("button",{name:"Review my draft",exact:true});
  const text=page.getByRole("textbox",{name:"Your draft",exact:true});
  const name=page.getByLabel("Name of the record");
  const record=page.getByLabel("Passage from the record");
  try {
    await Promise.all([
      page.waitForRequest("**/app.js"),
      page.getByRole("link",{name:"Return to the writing review"}).click(),
    ]);
    await text.fill(draft);
    await name.fill(source.name);
    await record.fill(source.text);
    assert.equal(await review.isDisabled(),true,"Review must wait for its click handler");
    assert.equal(await page.locator("#local-button").isDisabled(),true);
    assert.equal(await page.locator("#detailed-button").isDisabled(),true);
    assert.match(await page.locator("#review-route").innerText(),/keep writing/i);
    await review.evaluate(button=>button.click());
  } finally {
    resume();
  }
  await page.waitForLoadState("load");
  assert.equal(await text.inputValue(),draft);
  assert.equal(await name.inputValue(),source.name);
  assert.equal(await record.inputValue(),source.text);
  assert.equal(await review.isEnabled(),true);
  assert.equal(await page.locator("#local-button").isEnabled(),true);
  assert.equal(await page.locator("#detailed-button").isEnabled(),true);
  assert.doesNotMatch(await page.locator("#review-route").innerText(),/keep writing/i);
  assert.equal(requests.filter(r=>r.method==="POST").length,0);
  await review.click();
  await page.locator(".review-check h4").waitFor();
  const posts=requests.filter(r=>r.method==="POST");
  assert.deepEqual(posts.map(r=>r.path),["/api/review"]);
  const sent=JSON.parse(posts[0].body.toString());
  assert.equal(sent.draft,draft);
  assert.equal(sent.source.name,source.name);
  assert.equal(sent.source.text,source.text);
  assert.equal(modelInputs.length,1);
  assert.equal(await page.locator(".component-scores button[data-axis]").count(),5);
});
