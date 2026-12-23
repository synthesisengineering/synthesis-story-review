// Read the actual ZIP and exercise its server using the official MCP client.
// Public mode has one fixed target, no redirects and no arbitrary story input.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {writeFile} from "node:fs/promises";
import {join} from "node:path";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StreamableHTTPClientTransport} from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import {libraryTrial} from "../../library-reading.mjs";

const [origin,zip,out]=process.argv.slice(2);
const read=name=>execFileSync("unzip",["-p",zip,name],{encoding:"utf8"});
const manifest=JSON.parse(read(".codex-plugin/plugin.json"));
assert.equal(manifest.mcpServers,"./.mcp.json");
const [target]=Object.values(JSON.parse(read(manifest.mcpServers.slice(2))).mcpServers);
assert.equal(target.url,"https://storyreview-mcp.synthesiswork.org/mcp");
assert.equal(target.extensions["com.openai"].auth.type,"none");
assert.ok(!target.headers);
const endpoint=new URL(target.url);
const live=origin===endpoint.origin;
assert.ok(live || /^http:\/\/127\.0\.0\.1:\d+$/.test(origin));
const url=new URL(endpoint.pathname,origin);
const client=new Client({name:"story-review-package-check",version:manifest.version});
const sent=[];
const transport=new StreamableHTTPClientTransport(url,{fetch:async(address,init)=>{
  const req=new Request(address,init);
  assert.equal(req.url,url.href);
  assert.equal(req.headers.has("authorization"),false);
  if(req.method==="POST"){
    const info=await req.clone().json();
    if(info.method==="tools/call") sent.push({name:info.params.name,args:info.params.arguments});
  }
  const response=await fetch(req,{redirect:"error",signal:AbortSignal.timeout(15000)});
  assert.equal(response.headers.get("mcp-session-id"),null);
  assert.match(response.headers.get("cache-control")||"",/no-store/);
  assert.ok(response.ok,"MCP response "+response.status);
  return response;
}});
const prompts=manifest.extensions["com.openai"].review.test_cases;
async function call(index,args){
  const result=await client.callTool({name:prompts.positive[index].tools_triggered,arguments:args});
  assert.ok(!result.isError,JSON.stringify(result.content).slice(0,150));
  assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);
  if(args.unit==="distinct_visitors"){
    const reading=result.content[1];
    assert.equal(reading.type,"text");
    assert.equal(reading.text,result.structuredContent.explanation);
    assert.match(reading.text,/24 to 36 distinct visitors.*12 more.*1\.5×.*50% increase/);
    assert.match(reading.text,/hourly average.*counts for each hour/i);
  }
  return result.structuredContent;
}
try {
  await client.connect(transport);
  const server=client.getServerVersion();
  assert.equal(server.version,manifest.version);
  const catalog=(await client.listTools()).tools;
  const names=catalog.map(t=>t.name);
  assert.deepEqual(new Set(names),new Set(prompts.positive.map(c=>c.tools_triggered)));
  const linked=catalog.filter(t=>t._meta?.ui?.resourceUri);
  assert.deepEqual(linked.map(t=>t.name),["compare_attendance_counts"]);
  const uri=linked[0]._meta.ui.resourceUri;
  assert.match(uri,/^ui:\/\/story-review\/attendance-v\d+\.html$/);
  const {contents}=await client.readResource({uri});
  assert.equal(contents.length,1);
  assert.equal(contents[0].mimeType,"text/html;profile=mcp-app");
  assert.equal(contents[0].uri,uri);
  assert.equal(contents[0]._meta.ui.domain,endpoint.origin);
  assert.deepEqual(contents[0]._meta.ui.csp,{connectDomains:[],resourceDomains:[]});
  assert.match(contents[0].text,/ui\/notifications\/tool-result/);
  const worked=await call(0,{});
  assert.equal(worked.story,libraryTrial.input.draft);
  assert.equal(worked.records.join("\n\n"),libraryTrial.input.source.text);
  assert.deepEqual(worked.ratings,libraryTrial.reply.profile);
  assert.equal(worked.story.split(/\s+/u).length,553);
  assert.equal(worked.story.split("\n\n").length,9);
  assert.equal(worked.average,78.8);
  assert.match(worked.keep,/brass key/);
  assert.match(worked.checks.staffing,/six evenings is approved/);
  assert.match(worked.checks.board,/discussion/);
  assert.match(worked.checks.attendance,/entries/);
  assert.match(worked.ask[0].question,/distinct visitors/);
  assert.match(worked.ask[1].question,/extra time/);
  const counts=await call(1,{unit:"entries",earlierCount:12,laterCount:24,earlierMinutes:60,laterMinutes:180});
  assert.deepEqual(counts.ratesPerHour,[12,8]);
  assert.deepEqual(counts.limits,["unequal_windows","repeat_visits_possible"]);
  const distinct=await call(2,{unit:"distinct_visitors",earlierCount:24,laterCount:36,earlierMinutes:120,laterMinutes:120});
  assert.deepEqual(distinct.earlier,{count:24,minutes:120});
  assert.deepEqual(distinct.later,{count:36,minutes:120});
  assert.equal(distinct.totalRatio,1.5);
  assert.equal(distinct.change,12);
  assert.equal(distinct.percentChange,50);
  assert.equal(distinct.ratesPerHour,null);
  const zero=await call(3,{unit:"entries",earlierCount:0,laterCount:9,earlierMinutes:60,laterMinutes:60});
  assert.equal(zero.percentChange,null);
  const action=await call(4,{claim:"decision",record:"discussion",sameProposalAndPeriod:true});
  assert.equal(action.result,"decision_unconfirmed");
  assert.equal(sent.length,5);
  assert.deepEqual(sent[0].args,{});
  const proof={at:new Date().toISOString(),url:url.href,server,client:"Official MCP SDK, direct calls",names,sent,uri,
    worked,counts,distinct,zero,action};
  await writeFile(join(out,"protocol.json"),JSON.stringify(proof,null,2)+"\n",{flag:"wx"});
  console.log("MCP",url.href,server.version,"5 calls, library 553/9, gate log and notice, five saved ratings, average",worked.average);
} finally { await client.close(); }
