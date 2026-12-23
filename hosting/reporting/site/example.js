"use strict";
const el=id=>document.getElementById(id);
function node(tag, value) {
  const item=document.createElement(tag);
  if (value!==undefined) item.textContent=value;
  return item;
}
const gate=(earlierCount,laterCount,earlierMinutes,laterMinutes,unit="entries")=>
  ({unit,earlierCount,laterCount,earlierMinutes,laterMinutes});
const lessons=[
  ["The library story","Open the example",{}, "No draft needed. Read the complete story and its saved review."],
  ["Entries and visitors","Compare counts",gate(12,24,60,180),"12 entries in 60 minutes and 24 in 180 minutes."],
  ["Distinct visitors","Compare visitors",gate(24,36,120,120,"distinct_visitors"),"24 and 36 distinct visitors, each in 120 minutes."],
  ["Starting at zero","Check the change",gate(0,9,60,60),"Zero and nine entries, each in 60 minutes."],
  ["A promised decision","Compare actions",{claim:"decision",record:"discussion",sameProposalAndPeriod:true},"Decision and discussion, same proposal and period. No quotations."],
  ["Confidential notes","See how to proceed",null,"Compare the lead and the notice in the conversation. Check the actor, date and exact verb. Keep private records out of the remote tools."],
  ["Missing evidence","See what to ask",null,"What did each number count? How long was each observation? The totals alone cannot tell us whether the rate rose."],
  ["Restricted access","See the alternative",null,"The reporting tools cannot log in or retrieve an article. Keep your password private. Work with an excerpt you have permission to share."]
];
const dimensions=["Reader value","Contribution","Specificity","Clarity","Engaging writing"];
const list=el("list"), run=el("run"), answer=el("answer"), statusLine=el("status");
const select=node("select");
select.setAttribute("aria-label","Choose a reporting check");
list.before(select);
let selected=0, cases=[], requestId=0, active;
function choose(i,focus=true){
  if(active) active.abort();
  selected=i;
  select.selectedIndex=i;
  Array.from(list.children).forEach((b,j)=>i===j?b.setAttribute("aria-current","step"):b.removeAttribute("aria-current"));
  el("counter").textContent="Example "+(i+1)+" of 8 · "+(lessons[i][2]?"Connected check":"In the conversation");
  el("case-title").textContent=lessons[i][0];
  el("question").textContent=cases[i].prompt;
  el("data").textContent=lessons[i][2] ? lessons[i][3] : "Local example. No request goes to the reporting tools.";
  run.textContent=lessons[i][1];
  run.hidden=false;
  run.disabled=false;
  statusLine.textContent="";
  answer.hidden=true;
  answer.replaceChildren();
  if(focus) el("case-title").focus({preventScroll:true});
}
function explain(label,value,parent=answer) {
  const p=node("p");
  p.append(node("strong",label+" "),value);
  parent.append(p);
}
function disclosure(title) {
  const d=node("details");
  d.append(node("summary",title));
  answer.append(d);
  return d;
}
function reading(a) {
  answer.append(node("h3",a.title+" · "+a.average+"/100"),node("p",a.kind));
  const scores=node("div");
  scores.className="scores";
  a.ratings.forEach((row,i)=>{
    const cell=node("div",dimensions[i]);
    cell.append(node("strong",row.points));
    scores.append(cell);
  });
  answer.append(scores);
  explain("Change the claim.",a.change);
  explain("Keep the close.",a.keep);
  explain("Check the board’s plans.",a.checks.board);
  explain("What the notice does cover.",a.checks.staffing);
  for(const item of a.ask) explain("Ask "+item.who+".","“"+item.question+"”");
  const story=disclosure("Read all nine paragraphs");
  story.className="copy";
  a.story.split("\n\n").forEach(p=>story.append(node("p",p)));
  const records=disclosure("Gate log and board notice");
  a.records.forEach(p=>records.append(node("p",p)));
  const reasons=disclosure("Why each rating?");
  a.ratings.forEach((r,i)=>explain(dimensions[i]+" · ¶"+r.paragraph,"“"+r.quote+"” "+r.reason,reasons));
}
function results(a){
  if(a.story) return reading(a);
  if(a.result) answer.append(node("h3","Discussion leaves the decision open"));
  else {
    const entries=a.unit==="entries";
    if(a.limits.includes("unequal_windows")){
      answer.append(node("h3","The periods differ in length"));
    }else{
      const n=Math.abs(a.change);
      const unit=entries?(n===1?"entry":"entries"):(n===1?"distinct visitor":"distinct visitors");
      const change=n===0?"No change in":n+(a.change>0?" more":" fewer");
      answer.append(node("h3",change+" "+unit));
    }
    if(a.ratesPerHour) explain("Entries per hour",a.ratesPerHour.join(" → "));
  }
  answer.append(node("p",a.explanation));
}
function reveal(){
  answer.hidden=false;
  answer.focus({preventScroll:true});
  if(answer.getBoundingClientRect().top > window.innerHeight*.55) {
    answer.scrollIntoView({block:"start"});
  }
}
// A small first-party client of the same stateless endpoint. Each example
// negotiates its own connection, just like an independent visitor.
async function rpc(method,params,signal,version,notify=false) {
  const headers={"Content-Type":"application/json","Accept":"application/json, text/event-stream"};
  if (version) headers["MCP-Protocol-Version"]=version;
  const message={jsonrpc:"2.0",method,params};
  if(!notify) message.id=++requestId;
  const response=await fetch("/mcp",{method:"POST",headers,body:JSON.stringify(message),signal,credentials:"omit"});
  if(!response.ok) throw Error("Connection unavailable");
  if(notify) return;
  const doc=await response.json();
  if(doc.id!==message.id || doc.error || !doc.result || doc.result.isError) throw Error("Invalid result");
  return doc.result;
}
run.addEventListener("click",async()=>{
  const i=selected, args=lessons[i][2];
  answer.replaceChildren();
  answer.hidden=true;
  if(!args){
    answer.append(node("h3","Keep this in the conversation"),node("p",lessons[i][3]));
    reveal();
    return;
  }
  const ticket=new AbortController();
  active=ticket;
  const timeout=setTimeout(()=>ticket.abort(),12000);
  run.disabled=true;
  statusLine.textContent="Checking the public example…";
  try{
    const init=await rpc("initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"story-review-examples",version:"1.2.0"}},ticket.signal);
    await rpc("notifications/initialized",{},ticket.signal,init.protocolVersion,true);
    const reply=await rpc("tools/call",{name:cases[i].tools_triggered,arguments:args},ticket.signal,init.protocolVersion);
    if(ticket!==active || selected!==i) return;
    results(reply.structuredContent);
    statusLine.textContent="";
    reveal();
  }catch{
    if(ticket===active && selected===i) statusLine.textContent="The check didn’t finish. Try again in a minute. Your example is still here.";
  }finally{
    clearTimeout(timeout);
    if(ticket===active) run.disabled=false;
  }
});
async function start(){
  const response=await fetch("/examples",{credentials:"omit"});
  const {positive,negative}=await response.json();
  cases=[...positive,...negative];
  lessons.forEach(([title],i)=>{
    const button=node("button");
    const number=String(i+1).padStart(2,"0");
    button.append(node("span",number),title);
    button.addEventListener("click",()=>choose(i));
    list.append(button);
    select.append(node("option",number+" · "+title));
  });
  select.addEventListener("change",()=>choose(select.selectedIndex,false));
  choose(0,false);
}
start().catch(()=>{statusLine.textContent="Reload to try the exercises, or open the worked review below.";});
