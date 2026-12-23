// A closed vocabulary for remote calls. Drafts and source text stay with the writer's host.
import {libraryPractice} from "../../library-reading.mjs";
import {hoursFollowUp, paragraphs, uncheckedDecisionPromises} from "../../writer-review.mjs";
import {attendanceResource} from "./attendance-view.mjs";

export const version = "1.2.0";
const count = {type:"integer", minimum:0, maximum:1_000_000_000};
const minutes = {type:"integer", minimum:1, maximum:525_600};
const action = {type:"string", enum:["discussion","decision","approval","rejection"]};
const shape = properties => ({type:"object", properties, required:Object.keys(properties), additionalProperties:false});
const annotations = {readOnlyHint:true, destructiveHint:false, idempotentHint:true, openWorldHint:false};
export const tools = [
  {
    name:"get_library_review", title:"Open the worked library feature",
    description:"Retrieve the public fictional story Thursday after six, its gate log and board notice, and its saved teaching review. Only for the practice story. Takes no text or URL. Label the ratings as a saved example.",
    inputSchema:shape({}), annotations
  },
  {
    name:"compare_attendance_counts", title:"Compare two attendance counts",
    description:"Compare two public counts at the writer’s request. For matching periods, report the difference, the ratio to the earlier count and the percentage change together when defined. Only entries have hourly rates. Use distinct_visitors only if the source distinguishes people. Ask about missing units, incompatible definitions or unknown durations first. Do not send private figures.",
    _meta:{ui:{resourceUri:attendanceResource.uri}},
    inputSchema:shape({unit:{type:"string", enum:["entries","distinct_visitors"]},
      earlierCount:count, laterCount:count, earlierMinutes:minutes, laterMinutes:minutes}), annotations
  },
  {
    name:"compare_board_actions", title:"Check what a meeting notice promises",
    description:"Compare two public action categories at the writer’s request. Discussion means consideration, decision means a scheduled decision or vote, approval and rejection are outcomes. Compare the same proposal and period. Ask about ambiguous actions. The tool receives labels only. Confirm the original wording in the conversation.",
    inputSchema:shape({claim:action, record:action, sameProposalAndPeriod:{type:"boolean"}}), annotations
  }
];

// This is the entire input vocabulary. An unsupported schema type fails closed.
function accepts(schema, args) {
  if (!args || typeof args !== "object" || Array.isArray(args)) return false;
  if (Object.keys(args).length !== schema.required.length) return false;
  return schema.required.every(name => {
    if (!Object.hasOwn(args,name)) return false;
    const field = schema.properties[name], value = args[name];
    switch (field.type) {
      case "integer": return Number.isSafeInteger(value) && value >= field.minimum && value <= field.maximum;
      case "string": return field.enum.includes(value);
      case "boolean": return typeof value === "boolean";
      default: return false;
    }
  });
}

function library() {
  const {original:{input,reply}} = libraryPractice();
  const lines = paragraphs(input.draft);
  const [notice] = uncheckedDecisionPromises(lines, [], [input.source]);
  const call = hoursFollowUp(reply.reportingDecision.passage, lines, [input.source]);
  const staffing = reply.facts.find(f => f.paragraph === 6 && f.kind === "supported");
  if (!notice?.decisionLimit || !call || !staffing || reply.profile.length !== 5) {
    throw Error("Worked example needs editorial review");
  }
  return {
    title:"Thursday after six", kind:"Saved editorial example using fictional reporting",
    url:"https://storyreview.synthesiswork.org/article-example.html",
    story:input.draft, records:input.source.text.split("\n\n"),
    ratings:reply.profile, average:reply.profile.reduce((sum,row)=>sum+row.points,0)/reply.profile.length,
    change:reply.plan[0].replacement, keep:reply.profile.find(p=>p.id==="engagement").quote,
    checks:{attendance:reply.reportingDecision.why, staffing:staffing.evidence.quote, board:notice.reason},
    ask:[reply.reportingDecision.followUp,call]
  };
}

// Keep unrounded numbers in the tool data. Avoid rounding a small change
// to 1× or a near-total drop to 100% in the explanation.
function measured(value) {
  const rounded = Number(value.toPrecision(4));
  const shown = rounded === 1 || rounded === 100 ? value : rounded;
  return (shown === value ? "" : "about ") + shown.toLocaleString("en-US", {
    useGrouping:false, maximumSignificantDigits:10
  });
}

function compare({unit,earlierCount:a,laterCount:b,earlierMinutes:t,laterMinutes:u}) {
  const entries = unit === "entries";
  const totalRatio = a ? b/a : null;
  const percentChange = a ? (b-a)*100/a : null;
  const limits = [], notes = [];
  if (t !== u) {
    limits.push("unequal_windows");
    const unitName = entries ? (a===1 ? "entry" : "entries") : (a===1 ? "distinct visitor" : "distinct visitors");
    const duration = n => n===1 ? "1 minute" : n+" minutes";
    notes.push(`The record shows ${a} ${unitName} in ${duration(t)} and ${b} in ${duration(u)}.`);
    notes.push("Compare the same hours before judging a change in attendance.");
  } else {
    const rising = b>a;
    const relative = a && a!==b
      ? `${measured(totalRatio)}× the earlier count (${measured(Math.abs(percentChange))}% ${rising ? "increase" : "decrease"})`
      : null;
    if (!entries) {
      const period = `${t}-minute`;
      const people = b===1 ? "distinct visitor" : "distinct visitors";
      if (a===b) {
        notes.push(`The count was unchanged at ${b} ${people} in each ${period} window.`);
      } else {
        notes.push(`Across two ${period} windows, the count ${rising ? "rose" : "fell"} from ${a} to ${b} ${people}.`);
        const change = `${Math.abs(b-a)} ${rising ? "more" : "fewer"}`;
        notes.push(relative ? `That is ${change}, or ${relative}.` : `That is ${change}.`);
      }
    } else if (a===b) {
      notes.push("The count was unchanged.");
    } else if (relative) {
      notes.push(`The later count was ${relative}.`);
    }
    notes.push("Check that the periods cover comparable hours and populations.");
  }
  if (entries) {
    limits.push("repeat_visits_possible");
    notes.push("Someone can enter more than once. A comparison of people needs records of distinct visitors.");
  } else if ((t>60 && a>0) || (u>60 && b>0)) {
    limits.push("no_hourly_breakdown");
    notes.push("The same person can appear in more than one hour and count only once in the full period. An hourly average of distinct visitors requires counts for each hour.");
  } else if (t<60 || u<60) {
    limits.push("partial_hour");
    notes.push("A count covering a period shorter than an hour cannot establish a full hour’s visitor count.");
  }
  if (!a) {
    limits.push("zero_baseline");
    notes.push("A zero baseline has no defined percentage change.");
  }
  notes.push("These totals alone cannot establish a cause.");
  return {unit,earlier:{count:a,minutes:t},later:{count:b,minutes:u},change:b-a, totalRatio, percentChange,
    ratesPerHour:entries ? [a*60/t,b*60/u] : null, limits, explanation:notes.join(" ")};
}

function decision({claim,record,sameProposalAndPeriod}) {
  if (!sameProposalAndPeriod) return {result:"check_scope",explanation:"Check that the item and period match before using this record for the claim."};
  if (claim === record) return {result:"same_action",explanation:"The action categories match. Confirm the actor, dates and exact words in the source before relying on it."};
  if (claim === "decision" && record === "discussion") return {result:"decision_unconfirmed",explanation:"The notice promises discussion. Which record schedules a vote or decision?"};
  return {result:"check_action",explanation:"The actions differ. Check the notice or minutes for the precise action. An agenda alone cannot establish the outcome of a vote."};
}

const operations = new Map([["get_library_review",library],["compare_attendance_counts",compare],["compare_board_actions",decision]]);
export function runTool(name,args) {
  const tool = tools.find(item=>item.name===name);
  if (!tool || !accepts(tool.inputSchema,args)) return {isError:true,content:[{type:"text",text:"Use only the listed fields and their permitted values. Leave drafts and excerpts in the conversation."}]};
  const data = operations.get(name)(args);
  const content=[{type:"text",text:JSON.stringify(data)}];
  // Give chat clients the comparison and its reporting limit together in plain language.
  if (data.unit==="distinct_visitors") content.push({type:"text",text:data.explanation});
  return {structuredContent:data,content};
}
