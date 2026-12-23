// A static MCP Apps resource. Only the containing host supplies the result.
export const attendanceResource = {
  uri:"ui://story-review/attendance-v1.html",
  name:"Attendance comparison",
  mimeType:"text/html;profile=mcp-app"
};

export const attendanceHTML = String.raw`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Attendance comparison</title>
<style>
:root { color-scheme:light dark }
:root[data-theme=light] { color-scheme:light }
:root[data-theme=dark] { color-scheme:dark }
:root { --ink:light-dark(#132f28,#f0f7f2); --muted:light-dark(#486158,#b8cec2);
  --accent:light-dark(#116249,#82dfbc); --paper:light-dark(#fff,#18231f);
  --wash:light-dark(#edf6f0,#22392f); --rule:light-dark(#d4e2da,#3c534a);
  --before:light-dark(#739587,#89a89a); }
* { box-sizing:border-box }
body { margin:0; color:var(--ink); font:15px/1.45 system-ui,sans-serif;
  font-variant-numeric:tabular-nums; overflow-wrap:anywhere }
main { background:var(--paper); border:1px solid var(--rule); border-radius:16px;
  padding:clamp(14px,4vw,22px) }
h2,p,dl,dd { margin:0 }
h2,dd { font:600 1.42rem/1.2 Georgia,serif; letter-spacing:-.02em }
p,dt,.period { color:var(--muted); font-size:.88rem }
h2+p { margin-top:4px }
.period { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-top:10px }
.period b { color:var(--ink); font-size:1rem }
.period .bar { flex:1; background:var(--wash); border-radius:3px }
.period i { display:block; background:var(--before); height:9px; border-radius:3px }
.period+.period i { background:var(--accent) }
.period span:first-child { min-width:3.6em }
.period b { text-align:right; min-width:var(--digits,2ch); max-width:55% }
dl { display:flex; flex-wrap:wrap; gap:12px; padding:14px; margin:16px 0 12px;
  border-radius:10px; background:var(--wash) }
dl div { flex:1 0 auto; max-width:100% }
dt { font-size:.8rem }
dd { color:var(--accent); margin-top:3px }
summary { cursor:pointer; font-weight:600; color:var(--accent); padding:12px 0 4px }
summary:focus-visible { outline:2px solid var(--accent); outline-offset:2px }
details p { margin:5px 0 }
/* The frame is the card's viewport. At 372px the inner row has 340px. */
@media (width < 372px) {
  dl { gap:6px; padding:12px }
  dl div { display:flex; align-items:baseline; flex-basis:100%; justify-content:space-between; gap:10px }
  dd { font-size:1.18rem; text-align:right }
  dt { flex-shrink:0 }
}
</style>
<main aria-live="polite" aria-atomic="true">Waiting for the attendance comparison…</main>
<script>
"use strict";
const panel=document.querySelector("main");
const fallback="The comparison is unavailable. Check the figures in the conversation.";
function add(parent,tag,text) {
  const item=document.createElement(tag);
  if(text!==undefined) item.textContent=text;
  parent.append(item);
  return item;
}
function period(p) {
  return Number.isSafeInteger(p?.count) && p.count>=0 && p.count<=1e9 &&
    Number.isSafeInteger(p.minutes) && p.minutes>0 && p.minutes<=525600;
}
function figure(n,signed=false) {
  const value=Math.abs(n), short=Number(value.toPrecision(4));
  const shown=short===1 || short===100 ? value : short;
  return (shown===value?"":"≈ ")+(n<0?"−":signed && n>0?"+":"")+
    shown.toLocaleString("en-US",{maximumSignificantDigits:10});
}
function render(result) {
  const data=result?.structuredContent;
  const {unit,earlier:a,later:b,change,totalRatio,percentChange,ratesPerHour,explanation}=data||{};
  const people=unit==="distinct_visitors";
  if(result?.isError || (!people && unit!=="entries") || !period(a) || !period(b) ||
    change!==b.count-a.count || totalRatio!==(a.count?b.count/a.count:null) ||
    percentChange!==(a.count?change*100/a.count:null) || typeof explanation!=="string" ||
    !explanation.trim() || explanation.length>2000 ||
    (people ? ratesPerHour!==null : !Array.isArray(ratesPerHour) || ratesPerHour.length!==2 ||
      ratesPerHour[0]!==a.count*60/a.minutes || ratesPerHour[1]!==b.count*60/b.minutes)) {
    panel.textContent=fallback;
    return;
  }
  const matched=a.minutes===b.minutes;
  panel.replaceChildren();
  add(panel,"h2",people?"Distinct visitors":"Gate entries");
  const minutes=n=>n+(n===1?" minute":" minutes");
  add(panel,"p",matched?minutes(a.minutes)+" in each period":"The periods differ in length.");
  const max=Math.max(a.count,b.count,1);
  panel.style.setProperty("--digits",max.toLocaleString("en-US").length+"ch");
  for(const [name,p] of [["Earlier",a],["Later",b]]) {
    const row=add(panel,"div");
    row.className="period";
    add(row,"span",matched?name:name+" · "+minutes(p.minutes));
    if(matched) {
      const bar=add(row,"span");
      bar.className="bar";
      bar.setAttribute("aria-hidden","true");
      add(bar,"i").style.width=(p.count/max*100)+"%";
    }
    add(row,"b",p.count.toLocaleString("en-US"));
  }
  const metrics=add(panel,"dl");
  const metric=(name,value)=>{
    const pair=add(metrics,"div");
    add(pair,"dt",name);
    add(pair,"dd",value);
  };
  if(matched) {
    metric("Difference", (change>0?"+":"")+change.toLocaleString("en-US"));
    if(a.count) {
      metric("Later ÷ earlier",figure(totalRatio)+"×");
      metric("Change",figure(percentChange,true)+"%");
    } else {
      metric("Ratio and percent","Undefined");
    }
  } else if(!people) {
    metric("Earlier entries per hour",figure(ratesPerHour[0]));
    metric("Later entries per hour",figure(ratesPerHour[1]));
  } else {
    metrics.remove();
  }
  let caution=people?"Check that both counts cover comparable hours and populations.":
    "One visitor can enter more than once. Entries alone cannot tell you how many people came.";
  if(people && !matched) caution="Ask for counts over matching hours before comparing visitors.";
  else if(people && a.minutes>60 && (a.count || b.count)) caution="One person can visit in more than one hour. Ask for separate counts before reporting an hourly average.";
  else if(people && a.minutes<60) caution="Each period covers less than an hour. These counts cannot establish a full hour’s attendance.";
  add(panel,"p",caution);
  const details=add(panel,"details");
  add(details,"summary","What can I report?");
  add(details,"p",explanation);
}

// The bridge exchanges lifecycle and size messages only. No prompt or counts
// leave the view. A cancelled or failed result must clear the previous one.
if(window.parent!==window) {
  let ready=false, hostOrigin, lastSize="";
  const send=msg=>window.parent.postMessage({jsonrpc:"2.0",...msg},
    hostOrigin && hostOrigin!=="null"?hostOrigin:"*");
  const notify=(method,params={})=>send({method,params});
  const resize=new ResizeObserver(()=>{
    const width=Math.ceil(panel.getBoundingClientRect().width);
    const height=Math.ceil(panel.getBoundingClientRect().height);
    const size=width+"x"+height;
    if(size===lastSize) return;
    lastSize=size;
    notify("ui/notifications/size-changed",{width,height});
  });
  function theme(context) {
    if(["light","dark"].includes(context?.theme)) document.documentElement.dataset.theme=context.theme;
  }
  function receive(event) {
    const message=event.data;
    if(event.source!==window.parent || message?.jsonrpc!=="2.0") return;
    if(!ready) {
      if(message.id!==1 || message.method) return;
      if(!message.result?.protocolVersion || message.error) {
        panel.textContent=fallback;
        return;
      }
      hostOrigin=event.origin;
      theme(message.result.hostContext);
      ready=true;
      notify("ui/notifications/initialized");
      resize.observe(panel);
      return;
    }
    if(event.origin!==hostOrigin) return;
    switch(message.method) {
      case "ui/notifications/host-context-changed": theme(message.params); break;
      case "ui/notifications/tool-input":
        // Clear the old figures immediately without shrinking the frame between results.
        panel.style.minHeight=panel.getBoundingClientRect().height+"px";
        panel.textContent="Checking the counts…";
        break;
      case "ui/notifications/tool-result":
        panel.style.minHeight="";
        render(message.params);
        break;
      case "ui/notifications/tool-cancelled":
        panel.style.minHeight="";
        panel.textContent="Comparison cancelled.";
        break;
      case "ui/resource-teardown":
        resize.disconnect();
        window.removeEventListener("message",receive);
        panel.style.minHeight="";
        panel.replaceChildren();
        send({id:message.id,result:{}});
    }
  }
  window.addEventListener("message",receive);
  send({id:1,method:"ui/initialize",params:{protocolVersion:"2026-01-26",
    appInfo:{name:"Story Review attendance comparison",version:"1.0.0"},
    appCapabilities:{availableDisplayModes:["inline"]}}});
}
</script>
</html>`;
