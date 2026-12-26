"use strict";
const $=id=>document.getElementById(id);
const plan={
  team:[
    ["Placement and release",[
      ["devices","Enumerate the assigned GPU","Platform","On each vendor stack, confirm device identity, kernel and runtime compatibility. Each worker sees only its own GPU.","layout-2"],
      ["release","Roll back a release","Skill owner","Verify the image, weights, tokenizer, license and skill digests. Reject a modified skill, then restore the last known release and run a known ticket.","skills"],
      ["quality","Compare models on held-out work","Evaluation lead","Record per-skill thresholds before testing. Compare error classes, latency, memory and useful work per dollar on the proposed GPUs.","models-3"]
    ]],
    ["Access and disclosure",[
      ["isolation","Prove project separation","Security","Use distinct project markers. Try cross-project reads, search, cache reuse and downloads. Deny direct user access to worker and administration ports.","access-2"],
      ["revoke","Revoke access in flight","Identity owner","Revoke a member while a job runs. Confirm the answer is withheld, later sessions fail and the ledger retains only necessary metadata.","access"],
      ["external","Stop unauthorized disclosure","Data owner","Verify private data cannot leave even during an outage. With a simulated public proposal, test changed content, self-approval, expiry and replay.","external"]
    ]],
    ["Reliability and recovery",[
      ["queue","Run competing projects","Service owner","Mix a batch backlog with short requests. Check queue age, dispatch limits and useful throughput for each team against the agreed targets.","simulation-4"],
      ["drain","Take a host out of service","On-call operator","Drain one host under representative load. Check both model routes, reduced capacity notices, alerts and admission limits before adding it back.","simulation-3"],
      ["restore","Restore from an independent copy","Recovery lead","Recover in isolation. Apply current deletions and revocations, expire pending sends, reconcile uncertain jobs and record actual lost time and restore time.","recovery-2"]
    ]],
    ["Evidence and cost",[
      ["archive","Reconcile the audit export","Auditor","Compare independent checkpoints to the event stream. Stop the exporter, verify the alert and prove the backlog drains without gaps or duplicate events.","operations-2"],
      ["spend","Exercise budget exhaustion","Service owner","Race reservations against one budget. Replay a key, interrupt a request, then apply one evidence-backed correction. Check that total spend plus holds never exceeds the cap.","skills-2"],
      ["invoice","Close one sample month","Finance","Compare the device-time ledger with meter totals. Review idle allocation and unique provider receipts. Match the statement to the cost pool before considering chargeback.","money-2"]
    ]]
  ],
  home:[
    ["Safe local operation",[
      ["power","Measure sustained power and heat","Owner","Check supported hardware, cooling, clearances and electrical capacity. Record idle and loaded wall power and rehearse safe shutdown.","home-2"],
      ["offline","Disconnect the internet","Owner","Confirm the staged model still runs locally, private work stays local, no AI port is public and the owner can reach the recovery instructions.","home"],
      ["fit","Test the largest intended request","Owner","Run a long prompt and two simultaneous requests. Measure peak memory, wait time and answer quality with one warm model before trying model swaps.","models"]
    ]],
    ["Data and recovery",[
      ["private","Check local accounts and histories","Owner","Check disk encryption and local file permissions. If the machine is shared, verify separate histories, export consent and revocation for each account.","access-2"],
      ["copy","Restore personal data","Owner","Recover a test file, skill bundle and local state from an encrypted offline copy to a clean location. Repeat a known request using recovered material.","recovery-2"],
      ["budget","Set a monthly limit","Owner","Calculate hardware, power, cooling and backup cost. Establish a separate provider cap or disable external calls. Revisit the estimate after a month.","home-2"]
    ]]
  ]
};
const items=profile=>plan[profile].flatMap(([,checks])=>checks);
const ids=Object.keys(plan).flatMap(p=>items(p).map(row=>row[0]));
const format="private-cluster-review-v1";
const statuses={pending:"Untested",pass:"Pass",fail:"Fail"};
const refOK=s=>typeof s==="string" && (!s || /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(s));
const withProof=x=>x.status==="pass" && !!x.ref && refOK(x.ref);
let records=Object.fromEntries(ids.map(id=>[id,{status:"pending",ref:""}]));
let profile="team", dirty=false;

function report(){
  const checks=items(profile);
  const passed=checks.filter(([id])=>withProof(records[id])).length;
  const blocked=checks.filter(([id])=>records[id].status==="fail").length;
  const total=checks.length;
  $("progress").textContent=passed+" / "+total+" passed with evidence IDs";
  $("coverage").max=total;
  $("coverage").value=passed;
  $("decision").textContent=blocked ? blocked+" failed. Resolve failures before proceeding." :
    passed===total ? "Ready for human review. Verify each record before sign-off." :
    (total-passed)+" checks still need a pass with evidence.";
  $("decision").className=blocked?"warning":"";
  $("resume").disabled=dirty;
  $("export").disabled=ids.some(id=>!refOK(records[id].ref));
  if($("export").disabled) $("sheetNotice").textContent="Start with a letter or number. You can also use periods, underscores and hyphens.";
  else if(dirty) $("sheetNotice").textContent="Unsaved edits. Save a copy before opening another review or leaving this page.";
  for(const [id] of checks){
    const rec=records[id];
    const label=$(id+"-state");
    label.className=rec.status==="fail"?"warning":withProof(rec)?"correct":"";
    label.textContent=!refOK(rec.ref)?"Invalid reference":rec.status==="pass"&&!rec.ref?"Evidence needed":statuses[rec.status];
    $(id+"-printed").textContent=rec.ref||"—";
  }
}

function render(){
  $("systemName").textContent=profile==="team"?"Shared cluster":"Home system";
  document.querySelectorAll("[data-profile]").forEach(el=>{
    el.setAttribute("aria-pressed",String(el.dataset.profile===profile));
  });
  $("checks").replaceChildren();
  for(const [heading,rows] of plan[profile]){
    const section=document.createElement("section");
    section.innerHTML="<h2>"+heading+"</h2>";
    for(const [id,title,owner,action,chapter] of rows){
      const row=document.createElement("article");
      row.className="review-row";
      row.innerHTML=`<div class="eyebrow">${owner}</div><h3>${title}</h3>
        <p>${action} <a href="guide.html#${chapter}" target="_blank" rel="noopener">Procedure ↗</a></p>
        <div class="findings">
        <label>Result<select aria-label="Result for ${title}">
        <option value="pending">Untested</option>
        <option value="pass">Pass</option>
        <option value="fail">Fail</option></select></label>
        <label>Evidence ID<input type="text" maxlength="64" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Evidence ID for ${title}" placeholder="test-104"></label>
        <strong id="${id}-state"></strong><span id="${id}-printed" class="on-paper"></span></div>`;
      const select=row.querySelector("select"), input=row.querySelector("input");
      select.value=records[id].status;
      input.value=records[id].ref;
      select.onchange=input.oninput=()=>{
        records[id]={status:select.value,ref:input.value};
        dirty=true;
        report();
      };
      section.append(row);
    }
    $("checks").append(section);
  }
  report();
}

document.querySelectorAll("[data-profile]").forEach(b=>b.onclick=()=>{profile=b.dataset.profile;render();});
$("printReview").onclick=()=>window.print();
$("export").onclick=()=>{
  if(ids.some(id=>!refOK(records[id].ref)))return;
  const payload=JSON.stringify({format,profile,records},null,2);
  const url=URL.createObjectURL(new Blob([payload],{type:"application/json"}));
  const a=document.createElement("a");
  a.download="cluster-review.json";a.href=url;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
  dirty=false;
  report();
  $("sheetNotice").textContent="Download requested. Keep the file private.";
};
$("resume").onclick=()=>$("import").click();
$("import").onchange=async event=>{
  const file=event.target.files[0];
  if(!file)return;
  try{
    if(file.size>32768)throw Error();
    const data=JSON.parse(await file.text());
    if(dirty||data.format!==format||!Object.hasOwn(plan,data.profile)||typeof data.profile!=="string"||
      Object.keys(data.records).length!==ids.length)throw Error();
    const loaded={};
    for(const id of ids){
      const {status,ref}=data.records[id];
      if(typeof status!=="string"||!Object.hasOwn(statuses,status)||!refOK(ref))throw Error();
      loaded[id]={status,ref};
    }
    records=loaded;profile=data.profile;
    render();
    $("sheetNotice").textContent="Opened the saved review. Check that the evidence is still current.";
  }catch{
    $("sheetNotice").textContent="This review could not be opened. Check the format and save any changes first.";
  }finally{
    event.target.value="";
  }
};
render();
