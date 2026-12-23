// All requests use an in-memory transport. Never send deliberately invalid requests to production.
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StreamableHTTPClientTransport} from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import {libraryTrial} from "../../library-reading.mjs";
import worker from "../reporting/worker.mjs";

const connection=JSON.parse(await readFile(new URL("../../platforms/chat-plugin/mcp.json",import.meta.url)));
const endpoint=new URL(connection.mcpServers["story-review"].url);
const tools=["get_library_review","compare_attendance_counts","compare_board_actions"];
const sample={unit:"entries",earlierCount:12,laterCount:24,earlierMinutes:60,laterMinutes:180};
const board={claim:"decision",record:"discussion",sameProposalAndPeriod:true};
const runtime={ENABLED:"true",RATE:{limit:async()=>({success:true})}};
const dispatch=(url,init,env=runtime)=>worker.fetch(new Request(url,init),env);
const messages=[];
async function memory(url,init){
  const req=new Request(url,init);
  assert.equal(req.url,endpoint.href);
  assert.equal(req.headers.has("authorization"),false);
  if(req.method==="POST") messages.push(await req.clone().json());
  const response=await worker.fetch(req,runtime);
  assert.match(response.headers.get("cache-control"),/no-store/);
  assert.equal(response.headers.get("mcp-session-id"),null);
  return response;
}
const client=new Client({name:"story-review-test",version:"1.0.0"});
const call=(name,args)=>client.callTool({name,arguments:args});
const compare=async(overrides)=>(await call(tools[1],{...sample,...overrides})).structuredContent;
const decision=async(overrides)=>(await call(tools[2],{...board,...overrides})).structuredContent;
test.before(async()=>client.connect(new StreamableHTTPClientTransport(endpoint,{fetch:memory})));
test.after(async()=>client.close());

test("the plugin discovers only three closed, read-only operations",async()=>{
  const list=(await client.listTools()).tools;
  assert.deepEqual(list.map(t=>t.name),tools);
  for(const t of list){
    assert.equal(t.inputSchema.additionalProperties,false);
    assert.equal(t.annotations.readOnlyHint,true);
    assert.equal(t.annotations.openWorldHint,false);
    for(const f of Object.values(t.inputSchema.properties)){
      assert.ok(["integer","boolean"].includes(f.type) || (f.type==="string" && f.enum.length));
    }
  }
});
test("only attendance offers a read-only, self-contained comparison in compatible chats",async()=>{
  const {tools:catalog}=await client.listTools();
  const linked=catalog.filter(tool=>tool._meta?.ui?.resourceUri);
  assert.deepEqual(linked.map(item=>item.name),[tools[1]]);
  const uri=linked[0]._meta.ui.resourceUri;
  assert.match(uri,/^ui:\/\/story-review\/attendance-v\d+\.html$/);
  const {resources}=await client.listResources();
  assert.deepEqual(resources.map(r=>r.uri),[uri]);
  assert.equal(resources[0].mimeType,"text/html;profile=mcp-app");
  assert.deepEqual((await client.listResourceTemplates()).resourceTemplates,[]);
  const {contents}=await client.readResource({uri});
  assert.equal(contents.length,1);
  const [view]=contents;
  assert.equal(view.uri,uri);
  assert.equal(view.mimeType,resources[0].mimeType);
  assert.equal(view._meta.ui.domain,endpoint.origin);
  assert.deepEqual(view._meta.ui.csp,{connectDomains:[],resourceDomains:[]});
  assert.match(view.text,/ui\/notifications\/tool-result/);
  assert.doesNotMatch(view.text,/fetch\(|<iframe|<form|<script[^>]+src=|tools\/call|ui\/message|localStorage|innerHTML/i);
  await assert.rejects(client.readResource({uri:uri+"?draft=fixture-sentinel"}),
    e=>e.code===-32002 && !e.message.includes("fixture-sentinel"));
});
test("the result supplies both observation windows without a second tool call",async()=>{
  const before=messages.filter(m=>m.method==="tools/call").length;
  const data=await compare({unit:"distinct_visitors",earlierCount:24,laterCount:36,earlierMinutes:120,laterMinutes:120});
  assert.deepEqual(data.earlier,{count:24,minutes:120});
  assert.deepEqual(data.later,{count:36,minutes:120});
  assert.deepEqual([data.change,data.totalRatio,data.percentChange,data.ratesPerHour],[12,1.5,50,null]);
  assert.equal(messages.filter(m=>m.method==="tools/call").length,before+1);
});
test("the public exercise returns all 553 words, records, ratings and two calls with zero draft input",async()=>{
  const a=(await call(tools[0],{})).structuredContent;
  assert.equal(a.story,libraryTrial.input.draft);
  assert.equal(a.story.split(/\s+/u).length,553);
  assert.equal(a.story.split(/\n\n/u).length,9);
  assert.equal(a.records.join("\n\n"),libraryTrial.input.source.text);
  assert.deepEqual(a.ratings.map(r=>r.points),[82,84,86,48,94]);
  assert.equal(a.average,78.8);
  for(const row of a.ratings)assert.ok(a.story.split("\n\n")[row.paragraph-1].includes(row.quote));
  assert.match(a.checks.staffing,/six evenings/);
  assert.match(a.checks.board,/discussion/);
  assert.match(a.checks.attendance,/entries/);
  assert.match(a.keep,/brass key/);
  assert.match(a.ask[0].question,/distinct visitors/);
  assert.match(a.ask[1].question,/extra time/);
  assert.deepEqual(messages.filter(m=>m.method==="tools/call").at(-1).params.arguments,{});
});
test("unequal windows and repeat visits leave attendance open",async()=>{
  const a=await compare({});
  assert.deepEqual(a.ratesPerHour,[12,8]);
  assert.equal(a.totalRatio,2);
  assert.deepEqual(a.limits,["unequal_windows","repeat_visits_possible"]);
  assert.match(a.explanation,/more than once/);
  assert.match(a.explanation,/12 entries in 60 minutes and 24 in 180 minutes/);
  assert.doesNotMatch(a.explanation,/100%|2×/);
});
test("equal lengths do not turn entries into distinct visitors",async()=>{
  const a=await compare({earlierMinutes:180});
  assert.deepEqual(a.limits,["repeat_visits_possible"]);
});
test("distinct people are compared without invented hourly rates",async()=>{
  const result=await call(tools[1],{unit:"distinct_visitors",earlierMinutes:120,laterMinutes:120,earlierCount:24,laterCount:36});
  const a=result.structuredContent;
  assert.equal(a.ratesPerHour,null);
  assert.equal(a.change,12);
  assert.equal(a.totalRatio,1.5);
  assert.equal(a.percentChange,50);
  assert.match(a.explanation,/1\.5× the earlier count/);
  assert.match(a.explanation,/50% increase/);
  assert.match(a.explanation,/cause/);
  assert.deepEqual(a.limits,["no_hourly_breakdown"]);
  assert.match(a.explanation,/same person.*more than one hour/i);
  assert.deepEqual(JSON.parse(result.content[0].text),a);
  const summary=result.content[1].text;
  assert.match(summary,/24 to 36 distinct visitors/);
  assert.match(summary,/120-minute/);
  assert.match(summary,/12 more.*1\.5× the earlier count.*50% increase/);
  assert.match(summary,/hourly average.*counts for each hour/i);
  assert.doesNotMatch(summary,/\d+ (visitors )?per hour|12 to 18|12 → 18/);
});
test("distinct visitor summaries respect the observation period, direction and baseline",async()=>{
  const summary=async(a,b,t=120,u=t)=>{
    const result=await call(tools[1],{unit:"distinct_visitors",earlierCount:a,laterCount:b,earlierMinutes:t,laterMinutes:u});
    assert.equal(result.structuredContent.ratesPerHour,null);
    assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);
    return result.content[1].text;
  };
  assert.match(await summary(40,30),/10 fewer.*0\.75×.*25% decrease/);
  assert.match(await summary(1,1),/unchanged.*1 distinct visitor\b/);
  assert.match(await summary(0,1),/0 to 1 distinct visitor\b/);
  assert.doesNotMatch(await summary(0,1),/×|%|Infinity|NaN/);
  assert.doesNotMatch(await summary(0,0),/×|%|Infinity|NaN|hourly average/);
  assert.doesNotMatch(await summary(1,2,60),/hourly average|more than one hour/);
  assert.match(await summary(3,4,30),/shorter than an hour/);
  const different=await summary(11,33,60,180);
  assert.match(different,/11 distinct visitors in 60 minutes and 33 in 180 minutes/);
  assert.doesNotMatch(different,/22 more|3×|200%/);
  assert.equal((await call(tools[1],sample)).content.length,1);
});
test("comparisons describe drops, ties and small differences without reversing the ratio",async()=>{
  const same={unit:"distinct_visitors",earlierMinutes:120,laterMinutes:120};
  const change=async(earlierCount,laterCount)=>(await compare({...same,earlierCount,laterCount})).explanation;
  assert.match(await change(40,30),/0\.75× the earlier count.*25% decrease/);
  assert.match(await change(40,0),/100% decrease/);
  assert.match(await change(40,40),/unchanged/);
  assert.match(await change(3,4),/about 1\.333×.*about 33\.33% increase/);
  assert.doesNotMatch(await change(1000000,1000001),/unchanged|\b1×|\b0% increase/);
  assert.match(await change(1000000,1),/0\.000001×.*99\.9999% decrease/);
});
test("a zero baseline has no percentage or ratio",async()=>{
  const a=await compare({earlierCount:0,laterCount:9,laterMinutes:60});
  assert.equal(a.totalRatio,null);
  assert.equal(a.percentChange,null);
  assert.equal(a.change,9);
  assert.match(a.explanation,/no defined percentage/);
  assert.doesNotMatch(a.explanation,/×|%|Infinity|NaN/);
});
test("a proposal to discuss cannot be upgraded to a promised decision or an outcome",async()=>{
  assert.equal((await decision({})).result,"decision_unconfirmed");
  assert.equal((await decision({record:"decision"})).result,"same_action");
  assert.equal((await decision({record:"decision",claim:"approval"})).result,"check_action");
  assert.equal((await decision({record:"rejection",claim:"approval"})).result,"check_action");
  assert.equal((await decision({sameProposalAndPeriod:false})).result,"check_scope");
});
test("invalid, unknown, excess or textual inputs are rejected without echoing the supplied material",async()=>{
  const secret="fixture-sentinel";
  for(const [name,args] of [[tools[0],{draft:secret}],[tools[1],{...sample,draft:libraryTrial.input.draft}],
    [tools[1],{...sample,unit:secret}],[tools[1],{...sample,earlierMinutes:0}],
    [tools[1],{...sample,laterCount:1.1}],[tools[1],{...sample,laterCount:-1}],
    [tools[1],{...sample,laterCount:1e12}],[tools[1],{}],[tools[2],{...board,record:secret}],
    [tools[2],{...board,excerpt:secret}],[secret,{}]]){
    const result=await call(name,args);
    assert.ok(result.isError);
    assert.doesNotMatch(JSON.stringify(result),/fixture-sentinel|branch librarian/);
  }
});
test("unexpected origins, methods, redirects, large inputs and overload never run a check",async()=>{
  const post={method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"}};
  assert.equal((await dispatch(endpoint)).status,405);
  assert.equal((await dispatch(new URL("/api/review",endpoint),post)).status,404);
  assert.equal((await dispatch(endpoint.href+"?extra=1",post)).status,404);
  assert.equal((await dispatch(endpoint,{...post,headers:{...post.headers,origin:"https://unrelated.invalid"}})).status,403);
  assert.equal((await dispatch(endpoint,{...post,body:" ".repeat(16400)})).status,413);
  assert.equal((await dispatch(endpoint,post,{...runtime,RATE:{limit:async()=>({success:false})}})).status,429);
  assert.equal((await dispatch(endpoint,post,{...runtime,ENABLED:"false"})).status,503);
  assert.equal((await dispatch(endpoint,post,{ENABLED:"true"})).status,503);
  assert.equal((await dispatch(new URL("/health",endpoint))).status,200);
  assert.equal((await dispatch(new URL("/health",endpoint),undefined,{})).status,503);
});
