// Run from the demo directory. Pass --write to refresh the comparison CSV.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const engine = require("./simulation.js");
const profile = p=> engine.simulate(p);
const sample = profile({});
assert.deepEqual(profile({}), sample);
assert.equal(sample.total.offered, 950);
assert.equal(profile({rpm:0}).total.p95, null);
assert.equal(profile({rpm:0}).total.within, null);
assert.throws(()=>profile({modules:1,review:1}),RangeError);
assert.equal(profile({outage:true}).total.interrupted, 1);
assert.equal(profile({outage:true}).total.expired, 50);
assert.equal(profile({outage:true,review:2}).total.done, 950);
const host = profile({outage:true,pair:true,review:2});
assert.deepEqual(host.workers.filter(w=>w.fail).map(w=>w.model),[0,1]);
assert.equal(host.total.done,950);
assert.equal(host.incident.offered,260);
assert.equal(host.incident.good,205);
assert.equal(profile({outage:true,pair:true,review:2,burst:true}).total.expired,202);
assert.throws(()=>profile({modules:1,review:0,outage:true,pair:true}),RangeError);
assert.throws(()=>engine.memory({model:"unknown"}),RangeError);
assert.throws(()=>engine.cost({availability:120}),RangeError);
assert.equal(engine.cost({availability:0}).price,null);
assert.equal(profile({review:2,burst:true}).total.done, 1241);
assert.equal(profile({share:0}).lanes[1].within,null);
assert.equal(engine.cost({busy:0}).price,null);
assert.equal(engine.cost().price.toFixed(2),"4.70");
assert.equal(engine.memory({model:"qwen",bits:16,sequences:8,context:8192,capacity:80}).kv,9);
assert.equal(engine.memory({model:"mistral",bits:16,sequences:8,context:8192,capacity:80}).kv,10);
for(let i=0;i<200;i++) {
  const modules = i%8+1;
  const r = profile({seed:i,modules,review:Math.floor(i/8)%modules,share:i%101,rpm:i%60,
    outage:i%3===0,pair:i%3===0 && modules>1 && i%5<3,burst:i%2===0});
  assert.equal(r.total.done+r.total.interrupted+r.total.expired,r.total.offered);
  assert.equal(r.minutes.reduce((s,b)=>s+b.lost,0),r.total.offered-r.total.done);
  assert.equal(r.minutes.reduce((s,b)=>s+b.missed,0),r.total.offered-r.total.good);
  assert.equal(r.lanes.reduce((s,b)=>s+b.offered,0),r.total.offered);
  assert.ok(r.workers.every(w=>w.busy>=0 && w.busy<=3600+1e-6));
  assert.ok(r.jobs.every(j=>j.wait>=0 && j.wait<=60 && (j.state!=="done" || j.complete>=j.ttft)));
  for(const worker of r.workers){
    let free=0;
    for (const job of r.jobs.filter(j=>j.worker===worker.id)) {
      assert.ok(job.arrival+job.wait+1e-8>=free);
      if (worker.fail) {
        assert.ok(job.arrival+job.wait<1200 || job.arrival+job.wait+1e-8>=2145);
        if(job.complete!==null)assert.ok(job.arrival+job.complete<=1200+1e-8 || job.arrival+job.wait+1e-8>=2145);
      }
      free=job.complete!==null ? job.arrival+job.complete : 2145;
    }
  }
}
const comparisons = engine.compare();
const header = "profile,offered,completed,expired,interrupted,within10_pct,completed_p95_first_s,completed_p95_end_s,within10_p10_pct,within10_median_pct,within10_p90_pct";
const csv = header+"\n"+comparisons.map(r=>[r.name,r.offered,r.done,r.expired,r.interrupted,
  ...[r.within,r.p95,r.latency,r.p10,r.median,r.p90].map(n=>n.toFixed(3))].join(",")).join("\n")+"\n";
const target=__dirname+"/results/scenarios.csv";
if(process.argv.includes("--write")) fs.writeFileSync(target,csv);
assert.equal(fs.readFileSync(target,"utf8"),csv);
console.log("Simulation invariants and saved scenarios match.\n"+csv);

// Compare the whole-hour aggregate with the quarter hour affected by a host loss.
// Each point uses the same 30 seeds. Bounds describe variation across traces.
const sweep = Array.from({length:16},(_,i)=>{
  const rpm = (i+1)*2;
  const data = Array.from({length:30},(_,s)=>{
    const run=profile({rpm,review:2,seed:41+s,outage:true,pair:true});
    return [run.incident.within,run.total.within];
  });
  const quarter = data.map(r=>r[0]).sort((a,b)=>a-b);
  const whole = data.map(r=>r[1]).sort((a,b)=>a-b);
  assert.ok([...quarter,...whole].every(rate=>rate!==null && rate>=0 && rate<=100));
  return {rpm,lo:quarter[2],med:quarter[14],hi:quarter[26],
          hour:whole[14],meeting:quarter.filter(a=>a>=95).length};
});
assert.equal(sweep[7].meeting,1);
const survivalCSV = "requests_per_minute,host_loss_p10_pct,host_loss_median_pct,host_loss_p90_pct,hour_median_pct,host_loss_runs_at_least_95pct_of_30\n"+
  sweep.map(r=>[r.rpm,...[r.lo,r.med,r.hi,r.hour].map(n=>n.toFixed(3)),r.meeting].join(",")).join("\n")+"\n";
const x=n=>64+(n-2)*22.4;
const y=n=>317-n*2.48;
const coord=(r,key)=>x(r.rpm).toFixed(1)+","+y(r[key]).toFixed(1);
const points=key=>sweep.map(r=>coord(r,key)).join(" ");
const chart=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 768 395" role="img" aria-labelledby="title desc">
<title id="title">Meeting the ten-second target with one host offline</title>
<desc id="desc">At sixteen requests a minute the median over the hour was 95.2 percent. The median during the fault alone was 83.1 percent. The shaded band shows the tenth to ninetieth percentiles across thirty traces.</desc>
<g font-family="Arial, sans-serif" font-size="17" fill="#18393d">
<path d="M64 23h32" stroke="#006d69" stroke-width="4"/><text x="104" y="29">15-minute outage</text>
<path d="M292 23h33" stroke="#ac4313" stroke-width="4" stroke-dasharray="7 4"/><text x="334" y="29">Whole hour</text>
<rect x="498" y="15" width="28" height="17" fill="#b9e4d8"/><text x="536" y="29">Outage p10–p90</text>
${[0,25,50,75,100].map(n=>`<path d="M64 ${y(n)}H736" stroke="#b9c9c4"/><text x="53" y="${y(n)+6}" text-anchor="end">${n}%</text>`).join("\n")}
<polygon points="${points("hi")} ${sweep.slice().reverse().map(r=>coord(r,"lo")).join(" ")}" fill="#b9e4d8" fill-opacity=".9"/>
<polyline points="${points("med")}" stroke="#006d69" fill="none" stroke-width="4"/>
<polyline points="${points("hour")}" stroke="#ac4313" fill="none" stroke-width="4" stroke-dasharray="8 5"/>
${sweep.map(r=>`<circle cx="${x(r.rpm).toFixed(1)}" cy="${y(r.med).toFixed(1)}" r="4" fill="#006d69"/>`).join("\n")}
${[2,4,8,12,16,20,24,28,32].map(n=>`<text x="${x(n)}" y="345" text-anchor="middle">${n}</text>`).join("\n")}
<text x="400" y="380" text-anchor="middle">Requests per minute</text>
</g></svg>\n`;
for(const [file,body] of [["results/survival.csv",survivalCSV],["assets/survival.svg",chart]]){
  if(process.argv.includes("--write"))fs.writeFileSync(__dirname+"/"+file,body);
  assert.equal(fs.readFileSync(__dirname+"/"+file,"utf8"),body);
}
console.log("Host loss sweep and SVG match.\n"+survivalCSV);

// Sharing exercise. Account for every second of work and forbid overlapping slots.
const split=engine.compareSharing();
assert.deepEqual(split.runs.map(r=>[r.onTime,r.p95,r.atlasFinish,r.gpuSeconds]),[
  [0,179,180,384],[0,107,192,384],[12,4,225,444]
]);
assert.throws(()=>engine.compareSharing({workers:0}),RangeError);
for (let i=0;i<72;i++) {
  const {config,runs}=engine.compareSharing({
    workers:1+i%4,batches:1+i%16,batchSeconds:1+(17*i)%90,gap:1+i%30,chunk:1+i%24,overhead:i%11
  });
  for(const run of runs){
    const {events}=run;
    const ready=Array(config.workers).fill(0);
    for(const e of events){
      assert.ok(e.start>=ready[e.worker] && e.start>=e.arrival);
      assert.equal(e.finish-e.start,e.work+e.setup);
      ready[e.worker]=e.finish;
    }
    assert.equal(events.filter(e=>e.project==="birch").length,12);
    assert.equal(events.reduce((total,e)=>total+e.work,0),24+config.batches*config.batchSeconds);
    assert.equal(events.reduce((total,e)=>total+e.work+e.setup,0),run.gpuSeconds);
    assert.equal(Math.max(...events.filter(e=>e.project==="birch").map(e=>e.wait)),run.p95);
  }
}
console.log("Team dispatch and overlap checks passed.");
