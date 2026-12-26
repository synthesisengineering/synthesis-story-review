import assert from "node:assert/strict";
import test from "node:test";
import {methodVersion, estimateInvolvement, publicReference, measurements} from "../involvement.mjs";
import {buildReference} from "../evaluation/build-involvement-reference.mjs";

const counts=[{human:90,model:10},{human:80,model:20},{human:48,model:52},{human:20,model:80},{human:10,model:90}];
const scope={language:"English",genre:"Report",matchesReference:true};
const ref={id:"contract-only",method:methodVersion,description:"Synthetic reference for a contract test.",source:"Synthetic fixture",
  language:scope.language,genre:scope.genre,calibration:counts,test:counts,
  linear:{center:Array(8).fill(0),weights:Array(8).fill(0),cuts:[-4,-3,-2,-1]}};
const draft="People waited for the gates to open. ".repeat(24);

test("an explicit reference produces its reference-group probability and a bounded interval",()=>{
  const reading=estimateInvolvement(draft,ref,scope);
  assert.equal(reading.score,90);
  assert.deepEqual(reading.interval,[82,95]);
  assert.equal(reading.version,methodVersion);
  assert.equal(reading.referenceShare,50);
  assert.equal(estimateInvolvement(draft,ref,{...scope,claimedAuthor:"human"}).score,
    estimateInvolvement(draft,ref,{...scope,claimedAuthor:"model"}).score);
});

test("missing scope, mixed drafting, small samples, transfer failures and overlap with chance cannot yield scores",()=>{
  const variants=[
    [draft,null,scope,"unavailable"],[draft,ref,{},"unsupported"],[draft,ref,{...scope,mixed:true},"unsupported"],
    ["One line.",ref,scope,"insufficient-text"],["x".repeat(48001),ref,scope,"insufficient-text"],
    [draft,{...ref,linear:{...ref.linear,cuts:[-2,-1,1,2]}},scope,"indeterminate"],
    [draft,{...ref,test:[...counts.slice(0,-1),{human:18,model:2}]},scope,"indeterminate"],
    [draft,{...ref,test:[...counts.slice(0,-1),{human:90,model:10}]},scope,"indeterminate"],
  ];
  for(const [input,p,context,status] of variants) {
    const result=estimateInvolvement(input,p,context);
    assert.equal(result.status,status);
    assert.equal(result.score,null);
  }
  assert.equal(measurements("word ".repeat(119)),null);
});

test("exports only aggregate reference fields and rejects a repeated source group across splits",()=>{
  const released=publicReference({...ref,stories:[draft],linear:{...ref.linear,raw:draft},test:counts.map(r=>({...r,raw:draft}))});
  assert.ok(!JSON.stringify(released).includes(draft));
  assert.throws(()=>publicReference({...ref,method:"unknown"}));
  assert.throws(()=>buildReference(ref,[{text:draft,origin:"human",group:"same assignment",split:"fit"},
    {text:"A different article",origin:"model",group:"same assignment",split:"test"}]),/group crosses/);
});

test("the upper endpoint describes a reference sample and retains an interval",()=>{
  const rows=[...counts.slice(0,-1),{human:0,model:100}];
  const result=estimateInvolvement(draft,{...ref,calibration:rows,test:rows},scope);
  assert.equal(result.score,100);
  assert.ok(result.interval[0]<100);
});

function fictionalRows() {
  const rows=[];
  for (const split of ["fit","calibration","test"]) for (const origin of ["human","model"]) {
    for (let i=0;i<100;i++) {
      const group=[split,origin,i].join("-");
      const longWords=(origin==="model"?61:1)+i%53;
      const text=[group,"Café",...Array(longWords).fill("crossing"),...Array(120-longWords).fill("gate")].join(" ");
      rows.push({group,split,origin,text});
    }
  }
  return rows;
}

test("a complete reference rejects a reused assignment even when its label was reformatted",()=>{
  const rows=fictionalRows();
  rows[0].group="Desk 07";
  // Two independently drafted versions of one assignment may stay together.
  rows[100].group="Desk 07";
  const baseline=buildReference(ref,rows);
  assert.equal(baseline.test.reduce((n,band)=>n+band.human+band.model,0),200);
  for (const label of ["  Desk 07 ", "desk 07", "Desk\t 07", "Ｄｅｓｋ ０７"]) {
    rows.at(-1).group=label;
    assert.throws(()=>buildReference(ref,rows),{message:"A source group crosses reference splits. Check records 1 and 600."},label);
  }
  rows.at(-1).group="Desk 70";
  assert.deepEqual(buildReference(ref,rows),baseline);
});

test("an equivalent spelling of an accented passage cannot enter the test set a second time",()=>{
  const rows=fictionalRows();
  rows.at(-1).text=rows[0].text.normalize("NFD");
  assert.notEqual(rows.at(-1).text,rows[0].text);
  assert.throws(()=>buildReference(ref,rows),{message:"A reference text appears more than once. Check records 1 and 600."});
});
