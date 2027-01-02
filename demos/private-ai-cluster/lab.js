"use strict";
const $ = id => document.getElementById(id);
const number = (v,d=1) => v===null ? "—" : v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
const pct = v => v===null ? "—" : number(v)+"%";
const sec = v => v===null ? "—" : number(v)+" s";
const usd = v => v===null ? "unavailable" : "$"+number(v,2);
const metric = (v,label)=>`<div><strong>${v}</strong><span>${label}</span></div>`;
const home = {modules:1,equipment:3000,years:4,monthly:0,storage:10,external:0,availability:100,busy:10,idleW:20,busyW:320,hostW:50,pue:1,kwh:.2};
const memory = {model:"qwen",sequences:8,context:8192,bits:16,capacity:80};
const presets = {
  queue: Cluster.profiles.map((s,i)=>({name:[
    "Steady · 3 quick / 1 review","Burst · 3 quick / 1 review",
    "GPU loss · 3 quick / 1 review","GPU loss · 2 quick / 2 review",
    "Pilot · 2 quick / 2 review","Burst · 2 quick / 2 review",
    "Home · model swapping","Home · quick only",
    "Host loss · 3 quick / 1 review","Host loss · 2 quick / 2 review",
    "Host loss + burst · 2 / 2"
  ][i],data:{...Cluster.defaults,...s.config}})),
  sharing: [
    {name:"Batch before live tickets",data:Cluster.sharing},
    {name:"Expensive setup",data:{...Cluster.sharing,batches:8,batchSeconds:10,gap:6,overhead:5}},
    {name:"One shared worker",data:{...Cluster.sharing,workers:1}}
  ],
  cost: [{name:"Four-GPU pilot",data:Cluster.rates},{name:"Home workstation",data:home}],
  memory: [{name:"Quick model",data:memory},{name:"Review model",data:{...memory,model:"mistral"}},{name:"Home · 24 GiB",data:{...memory,bits:4,capacity:24,sequences:2}}],
  policy: Object.keys(Evidence.drills).map(name=>({name,data:{}}))
};
const definitions={
  queue:[
    ["modules","GPU modules",1,8],["review","Dedicated review GPUs",0,7],
    ["rpm","Requests per minute",0,60],["share","Review share",0,100,1,"%"],
    ["fast","Quick decode, tokens/s",5,250],["slow","Review decode, tokens/s",5,200],
    ["swap","Model reload",0,120,5," s"],["deadline","Queue deadline",0,180,5," s"],
    ["seed","Traffic seed",1,999],
    ["burst","Triple arrivals for 10 min"],["outage","Lose last GPU for 15 min"],
    ["pair","Also lose its partner GPU"]
  ],
  sharing:[
    ["workers","Shared GPUs",1,4],["batches","Atlas batches",1,32],
    ["batchSeconds","Work per batch",5,90,5," s"],["gap","Birch arrival interval",1,30,1," s"],
    ["chunk","Maximum piece size",1,30,1," s"],["overhead","Setup per extra piece",0,10,1," s"]
  ],
  memory:[["model","Text architecture",{"qwen":"Qwen3-8B","mistral":"Mistral Small 3.1 24B"}],
    ["capacity","Usable memory",8,256,1," GiB"],["bits","Weight precision",{"4":"4 bit","8":"8 bit","16":"16 bit"}],
    ["context","Tokens per sequence",1024,32768,1024],["sequences","Parallel sequences",1,64]],
  cost:[["modules","GPU modules",1,8],["busy","Billable share of uptime",0,100,1,"%"],
    ["availability","Availability",0,100,1,"%"],["equipment","System price, USD",0,500000,1000],
    ["years","Useful life, years",1,8],["monthly","Staff & support, USD/mo",0,12000,50],
    ["storage","Storage & backup, USD/mo",0,1500,10],["external","External AI, USD/mo",0,5000,10],
    ["idleW","Idle watts per GPU",0,500,5],["busyW","Active watts per GPU",0,1500,10],
    ["hostW","Other IT watts",0,2500,10],["pue","Facility power multiplier",1,2.5,.05],
    ["kwh","USD per kWh",0,1,.01]],
  policy:[]
};
let mode, cfg, step=0, index=0, latest;
const help = {
  sharing:"This separate exercise measures time to dispatch, with every job allowed to finish. Atlas submits all its batches at once. Birch sends 12 two-second requests starting one second later. Rotation gives the next free slot to the other waiting project when possible. Splitting assumes independent pieces and adds setup time on each extra piece. No running inference is interrupted.",
  queue:"The simulator follows one hour of arrivals and lets queued work finish. Dedicated review GPUs serve only the larger model. At zero dedicated GPUs, all workers may swap models. Each worker handles one request at a time. Arrival times and service speeds are hypothetical.",
  memory:"Weights use decimal parameter counts, cache uses two bytes per element, and each sequence can fill its entire context. The model reserves 20% of memory for runtime overhead. Test the real engine before declaring a fit.",
  cost:"The system price covers all hosts and GPUs. Adjust it separately when changing the GPU count. All hours outside productive use draw idle power. This simplified model uses a 730-hour month. External AI costs pass through separately.",
  policy:"These are recorded responses from the included Python service using one sequential drill, a 60-credit limit and a synthetic worker. Random IDs have short aliases. The browser does not authenticate users, contact providers or store secrets."
};
function loadView(){
  const name = location.hash.slice(1);
  mode = Object.hasOwn(presets,name) ? name : "queue";
  index = new Map([["outage",2],["home",6],["balanced",4],["host",9],["combined",10]]).get(name) ?? (mode==="queue"?4:0);
  document.querySelectorAll(".tabs button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.view===mode)));
  $("preset").innerHTML = presets[mode].map((s,i)=>`<option value="${i}">${s.name}</option>`).join("");
  $("preset").value=index;
  $("method").innerHTML=`<h2>How to read this</h2><p>${help[mode]}</p><a href="guide.html#${({queue:"simulation",sharing:"simulation-4",cost:"money",memory:"models",policy:"access"})[mode]}">Read the method →</a>`;
  reset();
}
function reset(){
  step=0;
  cfg={...presets[mode][index].data};
  $("fields").innerHTML=definitions[mode].map(([key,label,min,max,inc=1,suffix=""])=>{
    if (min===undefined) return `<label class="check"><input id="${key}" type="checkbox" ${cfg[key]?"checked":""}>${label}</label>`;
    if (typeof min==="object") return `<label>${label}<select id="${key}">${Object.entries(min).map(([n,v])=>`<option value="${n}" ${String(cfg[key])===n?"selected":""}>${v}</option>`).join("")}</select></label>`;
    return `<div><output aria-hidden="true" id="${key}Value" for="${key}"></output><label for="${key}">${label}</label><input id="${key}" type="range" min="${min}" max="${max}" step="${inc}" value="${cfg[key]}"></div>`;
  }).join("");
  draw();
}
function draw(){
  if(mode==="queue"){
    cfg.review=Math.min(cfg.review,cfg.modules-1);
    $("review").max=cfg.modules-1;
    $("review").disabled=cfg.modules===1;
    $("review").value=cfg.review;
    $("pair").disabled=cfg.modules===1||!cfg.outage;
    if($("pair").disabled)cfg.pair=$("pair").checked=false;
  }
  definitions[mode].forEach(([key,label,min,max,inc=1,suffix=""])=>{
    if (typeof min==="number") {
      const value=number(cfg[key],inc<1?2:0)+suffix;
      $(key+"Value").textContent=value;
      $(key).setAttribute("aria-valuetext",value);
    }
  });
  $("changed").hidden=!Object.keys(cfg).some(key=>cfg[key]!==presets[mode][index].data[key]);
  $("downloads").innerHTML=mode==="policy"?'<a href="kit.zip" download>Run the drill locally ↓</a>':'<button id="save">Save this run ↓</button>';
  ({queue:queues,sharing:teams,memory:fit,cost:costs,policy:policy})[mode]();
  if($("save")) $("save").onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(latest,null,2)],{type:"application/json"}));
    const a=document.createElement("a");
    a.href=url; a.download="cluster-"+mode+".json"; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),5000);
  };
}
function queues(){
  const r=latest=Cluster.simulate(cfg), t=r.total;
  $("headline").innerHTML=`<div class="stats">${metric(pct(t.within),"First token ≤10 s and completed")}${metric(sec(t.p95),"p95 first token, completed")}${metric(t.offered-t.done,"Lost out of "+t.offered)}</div>`;
  const ceiling=Math.max(5,Math.ceil(Math.max(...r.minutes.map(m=>m.arrivals))/5)*5);
  const bars=r.minutes.map((m,i)=>{
    const h=m.arrivals/ceiling*170, missed=m.missed/ceiling*170;
    return `<g><title>Minute ${i+1} · ${m.arrivals} arrived, ${m.missed} missed, ${m.lost} lost</title>
    <rect x="${41+11*i}" y="${190-h}" width="8" height="${h}" fill="#00746e"/>
    <rect x="${41+11*i}" y="${190-h}" width="8" height="${missed}" fill="#d75b20"/></g>`;
  }).join("");
  const labels=[0,10,20,30,40,50,60].map(i=>`<text x="${40+i*11}" y="213" text-anchor="middle">${i}</text>`).join("");
  const incident=cfg.outage?`<div class="callout"><strong>${cfg.pair?"Two-GPU host":"One GPU"} offline</strong>
    <p>Of ${r.incident.offered} requests arriving from minute 20 to 35, ${r.incident.good} met the target and ${r.incident.offered-r.incident.done} were lost.
    The affected ${cfg.pair?"workers are":"worker is"} ${r.workers.filter(w=>w.fail).map(w=>"GPU "+(w.id+1)).join(" and ")}.
    Recovery adds ${cfg.swap} seconds after the outage.</p></div>`:"";
  let comparison="";
  if(cfg.modules===4){
    const rows=[1,2].map(review=>{
      const o=cfg.review===review?r:Cluster.simulate({...cfg,review});
      return `<tr><td>${4-review} / ${review}</td><td>${o.total.offered-o.total.done}</td><td>${pct(o.total.within)}</td><td>${sec(o.total.p95)}</td></tr>`;
    });
    comparison=`<h2>Compare placements</h2>
      <div class="table-scroll"><table><thead><tr><th>Quick / review</th><th>Lost</th><th>On target</th><th>p95 first</th></tr></thead>
      <tbody>${rows.join("")}</tbody></table></div>
      <small>The same arrivals run through both four-GPU layouts. A one-GPU failure removes a review worker. A paired failure also removes one quick worker.</small>`;
  }
  $("display").innerHTML=`
    <h2>Arrivals by minute</h2>
    <div class="legend"><span>Met target</span><span>Late or lost</span></div>
    <svg class="plot" viewBox="0 0 720 224" role="img" aria-label="One hour of requests. ${t.good} of ${t.offered} met the target.">
    <path stroke="#c3d0c9" d="M40 20H700 M40 105H700 M40 190H700"/>
    ${cfg.outage?'<rect x="260" y="10" width="165" height="180" fill="#ffe3ce"/>':""}
    <text x="3" y="27">${ceiling}</text><text x="9" y="193">0</text>${bars}${labels}</svg>
    <small>${cfg.outage?"Shading marks the outage from minute 20 to 35. ":""}${cfg.burst?"The burst lasts from minute 20 to 30. ":""}Jobs count in their arrival minute.</small>
    <div class="table-scroll"><table><thead><tr><th>Route</th><th>Sent</th><th>Done</th><th>On target</th><th>p95 end</th></tr></thead>
    <tbody>${[...r.lanes,r.total].map((a,i)=>`<tr><td>${["Quick","Review","Both"][i]}</td><td>${a.offered}</td><td>${a.done}</td><td>${pct(a.within)}</td><td>${sec(a.latency)}</td></tr>`).join("")}</tbody></table></div>
    <p>${t.expired} expired in the queue and ${t.interrupted} were interrupted. Completed requests supply the latency percentiles. Every arrival counts toward the target. The largest queue sampled at minute boundaries was ${Math.max(...r.minutes.map(m=>m.waiting))}.</p>
    ${incident}${comparison}
    <h2>GPU time in use</h2>
    ${r.workers.map(w=>`<div class="barlabel">GPU ${w.id+1} · ${cfg.review?(w.model?"Review":"Quick"):"Shared, "+w.changes+" swaps"}${w.fail?" · outage":""} <strong>${pct(w.busy/36)}</strong></div><div class="bar teal"><i style="width:${w.busy/36}%"></i></div>`).join("")}
    <small>Includes initial processing, generation and model changes during the hour. Offline time counts as unused. This measures occupied wall time. Chip utilization needs a hardware counter.</small>`;
  $("downloads").insertAdjacentHTML("beforeend",'<a href="results/scenarios.csv" download>Compare 30 runs per scenario ↓</a><a href="guide.html#simulation-3">Explore the host-loss curve →</a>');
}
function teams(){
  const r=latest=Cluster.compareSharing(cfg);
  const names=["Arrival order","Rotate teams","Rotate and split"];
  const [fifo,rotate,split]=r.runs;
  $("headline").innerHTML=`<div class="eyebrow">Birch requests starting within 10 seconds</div><div class="stats teamstats">${r.runs.map((o,i)=>metric(o.onTime+" / 12",names[i])).join("")}</div>`;
  const timeline=(run,i)=>{
    const h=18, gutter=4, y0=8;
    const height=y0+cfg.workers*(h+gutter)+25;
    const block=(start,end,row,color)=>{
      const width=7.5*(Math.min(end,90)-start);
      if(width<=0)return "";
      return `<rect x="${30+7.5*start}" y="${y0+row*(h+gutter)}" width="${width}" height="${h}" fill="${color}" stroke="#fbfaf5" stroke-width=".7"/>`;
    };
    const dispatch=run.events.filter(e=>e.start<90).map(e=>
      block(e.start,e.start+e.setup,e.worker,"#395366")+
      block(e.start+e.setup,e.finish,e.worker,e.project==="atlas"?"#00746e":"#d75b20")).join("");
    return `<div class="barlabel"><strong>${names[i]}</strong></div>
      <svg class="plot slots" viewBox="0 0 720 ${height}" role="img" aria-label="${names[i]} dispatch timeline. ${run.onTime} of 12 short requests started in ten seconds.">
      ${Array.from({length:cfg.workers},(_,j)=>`<text x="4" y="${y0+14+j*(h+gutter)}">${j+1}</text>`).join("")}
      ${dispatch}
      ${[0,30,60,90].map(t=>`<text x="${30+7.5*t}" y="${height-6}" text-anchor="middle">${t}</text>`).join("")}
      </svg>`;
  };
  $("display").innerHTML=`
    <h2>How long does Birch wait?</h2>
    <p>Atlas submits ${cfg.batches} ${cfg.batches===1?"batch":"batches"} a second before the first of Birch’s 12 short requests arrives. This experiment measures the wait for a free worker.</p>
    <div class="table-scroll"><table><thead><tr><th>Dispatch</th><th>Birch p95 wait</th><th>Atlas finishes</th><th>GPU-seconds</th></tr></thead>
    <tbody>${r.runs.map((o,i)=>`<tr><td>${names[i]}</td><td>${o.p95} s</td><td>${o.atlasFinish} s</td><td>${number(o.gpuSeconds,0)}</td></tr>`).join("")}</tbody></table></div>
    <h2>The first 90 seconds</h2>
    <div class="legend"><span>Atlas batch</span><span>Birch ticket</span><span>Setup</span></div>
    ${r.runs.map(timeline).join("")}
    <small>Each numbered row shows one GPU. Empty space is idle time. The table includes the entire run, even when work finishes later.</small>
    <h2>What does splitting cost?</h2>
    <p>Dividing the work adds ${split.setup} GPU-seconds of setup. The last Atlas batch finishes at ${split.atlasFinish} s, compared with ${rotate.atlasFinish} s under simple rotation. Birch’s longest wait changes from ${fifo.p95} s in arrival order to ${split.p95} s with splitting.</p>
    <p>Try the expensive setup scenario. If rotation already meets the wait target, extra scheduling work may buy little.</p>`;
}
function fit(){
  const m=Cluster.memory(cfg);latest={config:cfg,result:m};
  $("headline").innerHTML=`<div class="stats">${metric(number(m.weights)+" GiB","Raw weights")}${metric(number(m.kv)+" GiB","Key/value cache")}${metric(number(m.free)+" GiB","Space after reserve")}</div>`;
  const maximum=Math.max(cfg.capacity,cfg.capacity-m.free);
  $("display").innerHTML=`<h2>${m.free<0?"Memory shortfall":"Within the estimate"}</h2>
  <div class="stack"><i style="width:${100*m.weights/maximum}%"></i><i style="width:${100*m.kv/maximum}%"></i><i style="width:${100*m.headroom/maximum}%"></i></div>
  <div class="legend"><span>Weights</span><span>Cache</span><span>Reserve</span></div>
  <p>${number(cfg.capacity-m.free)} GiB estimated for a ${cfg.capacity} GiB device, including ${number(m.headroom)} GiB reserved. ${m.free<0?"Try reducing parallel sequences or the context limit first.":"Measure peak allocation and test simultaneous long prompts before admitting users."}</p>
  <h2>Context sensitivity</h2>
  <div class="table-scroll"><table><thead><tr><th>Tokens each</th><th>Cache</th><th>Free after reserve</th></tr></thead><tbody>
  ${[2048,8192,16384,32768].map(context=>{const x=Cluster.memory({...cfg,context});return `<tr><td>${number(context,0)}</td><td>${number(x.kv)} GiB</td><td>${number(x.free)} GiB</td></tr>`;}).join("")}</tbody></table></div>
  <p>Text only. This excludes vision inputs, quantization metadata, allocator fragmentation and any extra copies of weights. The figures are planning estimates.</p>`;
}
function costs(){
  const m=Cluster.cost(cfg);latest={config:cfg,result:m};
  $("headline").innerHTML=`<div class="stats">${metric(usd(m.total),"Total per month")}${metric(number(m.gpuHours),"Productive GPU-hours")}${metric(usd(m.price),"Local cost per GPU-hour")}</div>`;
  const items=[["Hardware",m.capital],["Staff and support",cfg.monthly],["Storage and backup",cfg.storage],["Power",m.power],["External AI",cfg.external]];
  $("display").innerHTML=`<h2>Monthly costs</h2>
  ${items.map(([label,n])=>`<div class="barlabel">${label}<strong>${usd(n)}</strong></div><div class="bar ${label==="External AI"?"":"teal"}"><i style="width:${100*n/(m.total||1)}%"></i></div>`).join("")}
  <p>The site consumes an estimated ${number(m.energy)} kWh per month. Local costs total ${usd(m.local)}. ${m.price===null?"With no billable hours, the platform absorbs all fixed costs.":"Charge external invoices separately to avoid counting them twice."}</p>
  <h2>What if demand changes?</h2>
  <div class="table-scroll"><table><thead><tr><th>Billable share</th><th>GPU-hours</th><th>Local cost/hour</th></tr></thead><tbody>
  ${[10,25,35,50,75].map(busy=>{const n=Cluster.cost({...cfg,busy});return `<tr><td>${busy}%</td><td>${number(n.gpuHours)}</td><td>${usd(n.price)}</td></tr>`;}).join("")}</tbody></table></div>`;
  $("downloads").insertAdjacentHTML("beforeend",'<a href="guide.html#money-2">Reconcile the example month →</a><a href="kit/example-usage.json" download>Sample meter records ↓</a>');
}
const notes=[
  ["Alice submits a public example from the built-in catalog.","The same request key returns the first receipt. No new charge.","The key now refers to a different ticket. The service refuses the change.","Cleo belongs to Birch. She cannot read an Atlas job.","The quick worker used three of the sixteen reserved credits."],
  ["Alice proposes a second opinion on the public fan ticket.","Dev can inspect the exact proposal for Atlas.","The requester cannot sign off on her own proposal.","An approval referring to different content fails.","A matching approval completes the simulation. No provider receives data.","A second approval cannot reuse the decision."],
  ["Ben types the very same fan ticket as free text. Its origin makes it private.","The external path only accepts catalog examples, even if the words match.","Cleo’s team has no access to the review model."],
  ["A timeout leaves the outcome unknown. The ledger keeps the full 48-credit allowance as provisional usage.","The request key prevents an automatic second attempt.","Ben needs a 16-credit reservation. Only six remain.","Two successful quick runs and one uncertain review account for 54 credits. An operator must reconcile the timeout."],
  ["Cleo asks for extract-id. The skill is installed, but her project has no grant for it.","An operator grants the reviewed skill digest to Birch. Cleo repeats the denied request and receives the ID.","The operator withdraws the Birch grant. A new request for the same skill fails.","Birch paid three credits for one completed job. Neither denial cost anything."]
];
function policy(){
  const rows=Evidence.drills[presets.policy[index].name];
  $("headline").innerHTML=`<div class="eyebrow">Recorded drill ${index+1} / ${presets.policy.length} &nbsp; · &nbsp; Step ${step+1} of ${rows.length}</div><h2>${presets.policy[index].name}</h2><p>${notes[index][step]}</p>`;
  $("display").innerHTML=`<div class="actions"><button id="prev" ${step===0?"disabled":""}>Previous</button><button class="btn" id="next">${step===rows.length-1?"Next drill":"Next step"} →</button></div>`+
    rows.slice(0,step+1).reverse().map(([who,path,status,result])=>`<div class="receipt"><strong>${who} &nbsp; POST ${path}</strong><b class="${status>=400?"denied":""}">${status}</b><pre>${JSON.stringify(result,null,2)}</pre></div>`).join("");
  $("prev").onclick=()=>{step--;policy();$("prev").disabled?$("next").focus():$("prev").focus();};
  $("next").onclick=()=>{if(step===rows.length-1){index=(index+1)%presets.policy.length;$("preset").value=index;reset();}else{step++;policy();} $("next").focus();};
}
$("fields").addEventListener("input",e=>{
  const x=e.target;
  cfg[x.id]=x.type==="checkbox"?x.checked:x.id==="model"?x.value:Number(x.value);
  draw();
});
$("preset").onchange=()=>{index=Number($("preset").value);reset();};
$("reset").onclick=reset;
$("results").onclick=()=>{
  const target=$("headline");
  target.focus({preventScroll:true});
  target.scrollIntoView({block:"start"});
};
document.querySelectorAll(".tabs button").forEach(b=>b.onclick=()=>{location.hash=b.dataset.view;});
window.addEventListener("hashchange",()=>{if(location.hash!=="#main")loadView();});
loadView();
