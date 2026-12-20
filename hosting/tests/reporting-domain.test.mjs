// Exercise the Worker directly. No DNS, account or HTTP connection is involved.
import assert from "node:assert/strict";
import test from "node:test";
import server from "../../platforms/chat-plugin/mcp.json" with {type:"json"};
import worker from "../reporting/worker.mjs";

const path="/.well-known/openai-apps-challenge";
const target=new URL(path,server.mcpServers["story-review"].url);
const fixture="sample-Proof_12.3=";
function request({url=target,method="GET",value=fixture}={}){
  return worker.fetch(new Request(url,{method}),{OPENAI_APPS_CHALLENGE:value});
}

test("the dedicated host returns exactly the configured proof as uncacheable plain text",async()=>{
  const response=await request();
  assert.equal(response.status,200);
  assert.match(response.headers.get("content-type"),/^text\/plain(?:;|$)/i);
  assert.equal(response.headers.get("cache-control"),"no-store");
  assert.equal(response.headers.get("x-content-type-options"),"nosniff");
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()),new TextEncoder().encode(fixture));
  const head=await request({method:"HEAD"});
  assert.equal(head.status,200);
  assert.equal(await head.text(),"");
});

test("missing configuration and multiple values never produce a domain proof",async()=>{
  const missing=await worker.fetch(new Request(target),{});
  assert.equal(missing.status,404);
  for(const value of [null,0,""," ","one two","one\ntwo","one\r","one\n",["one","two"]]){
    const r=await request({value});
    assert.equal(r.status,404);
    assert.equal(await r.text(),"");
  }
});

test("a proof is limited to the plugin origin, exact path and read methods",async()=>{
  for(const url of [new URL(path,"https://elsewhere.invalid"),target.href.replace("https:","http:"),
    target.href+"/",target.href+"?token=another",new URL("/.well-known/other",target)]){
    const r=await request({url});
    assert.equal(r.status,404);
    assert.equal(await r.text(),"");
  }
  const rejected=await request({method:"POST"});
  assert.equal(rejected.status,405);
  assert.equal(rejected.headers.get("allow"),"GET, HEAD");
  assert.equal(await rejected.text(),"");
});
