import {Server} from "@modelcontextprotocol/sdk/server/index.js";
import {WebStandardStreamableHTTPServerTransport} from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {readRequestBody} from "@modelcontextprotocol/sdk/server/requestBody.js";
import {CallToolRequestSchema,ListToolsRequestSchema,ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,ReadResourceRequestSchema,McpError} from "@modelcontextprotocol/sdk/types.js";
import {runTool,tools,version} from "./tools.mjs";
import {attendanceResource,attendanceHTML} from "./attendance-view.mjs";
import edition from "../../platforms/chat-plugin/connected.json" with {type:"json"};
import connection from "../../platforms/chat-plugin/mcp.json" with {type:"json"};

const serviceOrigin = new URL(connection.mcpServers["story-review"].url).origin;
const clients = new Set(["https://chatgpt.com","https://platform.openai.com","https://chat.openai.com"]);
const assets = new Set(["/","/privacy","/terms","/support","/style.css","/example.js","/walkthrough.mp4"]);
const policy = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; media-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
function headersFor(response) {
  const headers=new Headers(response.headers);
  headers.set("Cache-Control","no-store");
  headers.set("X-Content-Type-Options","nosniff");
  headers.set("Referrer-Policy","no-referrer");
  headers.set("Content-Security-Policy",policy);
  headers.set("Permissions-Policy","camera=(), microphone=(), geolocation=()");
  return new Response(response.body,{status:response.status,headers});
}
const empty = (status,headers)=>new Response(null,{status,headers});

async function dispatch(request,env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (url.search) return empty(404);
  if (path==="/.well-known/openai-apps-challenge") {
    // OpenAI reads a single literal value on the declared service host.
    const proof=env.OPENAI_APPS_CHALLENGE;
    if (url.origin!==serviceOrigin || typeof proof!=="string" || !proof || /[^\x21-\x7e]/u.test(proof)) return empty(404);
    if (request.method!=="GET" && request.method!=="HEAD") return empty(405,{Allow:"GET, HEAD"});
    return new Response(request.method==="HEAD" ? null : proof,{headers:{"Content-Type":"text/plain; charset=utf-8"}});
  }
  const active = env.ENABLED==="true" && typeof env.RATE?.limit==="function";
  if (path==="/examples" && request.method==="GET") return Response.json(edition.review.test_cases);
  if (path==="/health" && request.method==="GET") {
    return Response.json({service:"story-review-mcp",version,active},{status:active?200:503});
  }
  if (path!=="/mcp") {
    if (!assets.has(path) || !env.ASSETS) return empty(404);
    if (request.method!=="GET" && request.method!=="HEAD") return empty(405,{Allow:"GET, HEAD"});
    if (["/privacy","/terms","/support"].includes(path)) url.pathname += ".html";
    if (path==="/") url.pathname="/index.html";
    return env.ASSETS.fetch(new Request(url,request));
  }
  if (request.method!=="POST") return empty(405,{Allow:"POST"});
  const origin = request.headers.get("origin");
  if (origin!==null && origin!==url.origin && !clients.has(origin)) return empty(403);
  if (!active) return empty(503);
  const admission = await env.RATE.limit({key:request.headers.get("cf-connecting-ip") || "local"});
  if (!admission.success) return empty(429,{"Retry-After":"60"});
  // Keep the limit even for streamed requests. Do not fan out batches of large example responses.
  const body = await readRequestBody(request,16_384);
  if (body.tooLarge) return empty(413);
  let message;
  try { message=JSON.parse(body.text); } catch { return empty(400); }
  if (!message || typeof message!=="object" || Array.isArray(message)) return empty(400);
  const server = new Server({name:"story-review-mcp",version},{capabilities:{tools:{},resources:{}}});
  server.setRequestHandler(ListResourcesRequestSchema,async()=>({resources:[attendanceResource]}));
  server.setRequestHandler(ListResourceTemplatesRequestSchema,async()=>({resourceTemplates:[]}));
  server.setRequestHandler(ReadResourceRequestSchema,async({params:{uri}})=>{
    if (uri!==attendanceResource.uri) throw new McpError(-32002,"Unknown reporting resource");
    return {contents:[{uri,mimeType:attendanceResource.mimeType,text:attendanceHTML,
      _meta:{ui:{domain:serviceOrigin,prefersBorder:false,csp:{connectDomains:[],resourceDomains:[]}}}}]};
  });
  server.setRequestHandler(ListToolsRequestSchema,async()=>({tools}));
  server.setRequestHandler(CallToolRequestSchema,async({params})=>runTool(params.name,params.arguments??{}));
  const transport = new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
  try {
    await server.connect(transport);
    return await transport.handleRequest(request,{parsedBody:message});
  } finally { await server.close(); }
}

export default {
  async fetch(request,env) {
    try { return headersFor(await dispatch(request,env)); }
    catch { return headersFor(empty(503)); }
  }
};
