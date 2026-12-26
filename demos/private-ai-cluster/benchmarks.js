"use strict";
const {cases,models}=Evidence;
const names={smol:"SmolLM2-360M",qwen:"Qwen2.5-0.5B",qwen3:"Qwen3-8B",mistral:"Mistral Small 3.1 24B"};
const $=id=>document.getElementById(id);
const ticket=$("ticket");
const list=Object.keys(names);
const predictions=(c,m)=>m==="rule"?c.rule:c.answers[m][0];
const modelName=m=>names[m]||"Local ID rule";
function choose(skill,start){
  const rows=cases.filter(c=>skill==="all"||c.skill===skill);
  const group=skill==="extract-id"?[...list,"rule"]:list;
  $("performance").innerHTML=group.map(m=>{
    const score=rows.filter(c=>predictions(c,m)===c.expected).length;
    return `<div class="barlabel">${modelName(m)} <strong>${score} / ${rows.length}</strong></div><div class="bar ${m==="rule"?"":"teal"}"><i style="width:${score*100/rows.length}%"></i></div>`;
  }).join("");
  ticket.replaceChildren(...rows.map(c=>{
    const n=cases.indexOf(c);
    return new Option(String(n+1).padStart(2,"0")+" · "+c.ticket,n);
  }));
  ticket.value=start===undefined?cases.indexOf(rows[0]):start;
  inspect();
}
function inspect(){
  const c=cases[Number(ticket.value)];
  const area=$("case");
  area.replaceChildren();
  const input=document.createElement("p");
  input.textContent=c.ticket;
  const correct=document.createElement("p");
  correct.textContent=(c.skill==="triage"?"Queue":"ID")+" expected · "+c.expected;
  area.append(input,correct);
  for(const m of (c.rule?[...list,"rule"]:list)){
    const answer=predictions(c,m);
    const row=document.createElement("div");
    row.className="case-row";
    [modelName(m),answer,answer===c.expected?"Correct":"Incorrect"].forEach((v,i)=>{
      const item=document.createElement(i===1?"code":"span");
      item.textContent=v;
      if(i===2)item.className=answer===c.expected?"correct":"warning";
      row.append(item);
    });
    area.append(row);
  }
}
function filter(skill,start){
  document.querySelectorAll("[data-skill]").forEach(el=>el.setAttribute("aria-pressed",String(el.dataset.skill===skill)));
  choose(skill,start);
}
document.querySelectorAll("[data-skill]").forEach(b=>b.onclick=()=>filter(b.dataset.skill));
ticket.onchange=inspect;
for(const [id,delta] of [["previous",-1],["forward",1]]) $(id).onclick=()=>{
  ticket.selectedIndex=(ticket.selectedIndex+delta+ticket.length)%ticket.length;
  inspect();
};
$("times").innerHTML=list.map(m=>{
  const r=models[m];
  return `<tr><td>${names[m]}</td><td>${r.valid}/72</td><td>${r.correct}/72</td><td>${printMillis(r.p95_first_ms)}</td><td>${printMillis(r.p95_total_ms)}</td><td><a aria-label="Download ${names[m]} measurements" href="results/${m}.json" download>Results ↓</a></td></tr>`;
}).join("");
function diagnose(){
  const m=$("diagnostic").value;
  const teams=["BILLING","ACCESS","HARDWARE"];
  const matrix=teams.map(()=>Array.from({length:4},()=>[]));
  cases.forEach((c,i)=>{
    if(c.skill!=="triage")return;
    const column=teams.indexOf(predictions(c,m));
    matrix[teams.indexOf(c.expected)][column<0?3:column].push(i);
  });
  const f1=matrix.reduce((sum,row,i)=>{
    const expected=row.flat().length;
    const predicted=matrix.reduce((n,r)=>n+r[i].length,0);
    return sum+2*row[i].length/(expected+predicted);
  },0)/teams.length;
  const labels=["Billing","Access","Hardware","Invalid"];
  const rows=matrix.map((row,i)=>`<tr><th scope="row">${labels[i]}</th>${row.map((group,j)=>{
    if(!group.length)return "<td>0</td>";
    const description=labels[i]+" tickets, "+(j===3?"invalid response":"routed to "+labels[j]);
    return `<td><button class="${i===j?"hit":"miss"}" data-ticket="${group[0]}" aria-label="${group.length} ${description}. Open case ${group[0]+1}">${group.length}</button></td>`;
  }).join("")}</tr>`).join("");
  const n=matrix.reduce((total,row,i)=>total+row[i].length,0);
  const invalid=matrix.reduce((total,row)=>total+row[3].length,0);
  $("matrix").innerHTML=`<div class="table-scroll" tabindex="0"><table>
    <thead><tr><th>Expected</th>${labels.map(x=>`<th scope="col">${x}</th>`).join("")}</tr></thead>
    <tbody>${rows}</tbody></table></div>
    <p><strong>${n} correct</strong> · ${12-invalid-n} misrouted · ${invalid} invalid · Macro F1 ${f1.toFixed(2)}</p>`;
  $("matrix").querySelectorAll("button").forEach(b=>b.onclick=()=>{
    filter("triage",Number(b.dataset.ticket));
    $("explorer").focus({preventScroll:true});
    $("explorer").scrollIntoView();
  });
}
$("diagnostic").replaceChildren(...list.map(k=>new Option(names[k],k)));
$("diagnostic").value="qwen";
$("diagnostic").onchange=diagnose;
diagnose();
document.querySelector('.lesson a').addEventListener("click",()=>filter("all",22));
choose("all",22);

function printMillis(value){
  return Math.round(value).toLocaleString("en-US")+" ms";
}
$("loadTimes").innerHTML=Object.entries(Evidence.load).map(([k,r])=>
  `<tr><th scope="row">${k}</th><td>${r.correct}/${r.attempts}</td><td>${printMillis(r.p95_first_ms)}</td><td>${printMillis(r.p95_total_ms)}</td><td>${r.completed_per_min.toFixed(1)}</td><td>${r.correct_per_min.toFixed(1)}</td></tr>`
).join("");
const first=Evidence.load[1], last=Evidence.load[8];
$("loadLesson").textContent="Moving from one to eight clients changed p95 completion time from "+printMillis(first.p95_total_ms)+" to "+printMillis(last.p95_total_ms)+". Correct answers per minute went from "+first.correct_per_min.toFixed(1)+" to "+last.correct_per_min.toFixed(1)+". Many answers were wrong at every level. Check quality before using throughput to size a service.";
