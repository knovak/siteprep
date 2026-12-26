/* Same pure functions drive the browser lab and the Node scenario export. */
(function (root) {
  "use strict";
  const defaults = {
    modules: 4, review: 1, rpm: 16, share: 20, fast: 65, slow: 32,
    outage: false, pair: false, burst: false, seed: 41, swap: 45, deadline: 60
  };
  const rates = {
    modules: 4, equipment: 120000, years: 4, monthly: 1600,
    busy: 35, availability: 95, idleW: 130, busyW: 650, hostW: 400,
    pue: 1.25, kwh: 0.15, external: 180, storage: 240
  };
  const sharing = {workers:2, batches:12, batchSeconds:30, gap:8, chunk:5, overhead:1};
  const profiles = [
    {name: "Steady", config: {}},
    {name: "Burst", config: {burst: true}},
    {name: "Outage", config: {outage: true}},
    {name: "Two review replicas", config: {outage: true, review: 2}},
    {name: "Balanced", config: {review: 2}},
    {name: "Balanced burst", config: {review: 2, burst:true}},
    {name: "Shared at home", config: {modules: 1, review: 0, rpm: 2, fast: 30, slow: 15}},
    {name: "One home model", config: {modules:1, review:0, rpm:2, share:0, fast:30, slow:15}},
    {name: "Host loss 3+1", config: {outage:true, pair:true}},
    {name: "Host loss 2+2", config: {outage:true, pair:true, review:2}},
    {name: "Host loss and burst 2+2", config: {outage:true, pair:true, review:2, burst:true}},
  ];

  function random(seed) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return (state + 0.5) / 4294967296;
    };
  }
  function quantile(data, p) {
    return data.length ? [...data].sort((a,b) => a-b)[Math.ceil(p*data.length)-1] : null;
  }
  function simulate(config = {}) {
    const c = {...defaults, ...config};
    if (!Number.isInteger(c.modules) || !Number.isInteger(c.review) ||
        c.modules < 1 || c.modules > 8 || c.review < 0 || c.review >= c.modules ||
        c.rpm < 0 || c.rpm > 100 || c.share < 0 || c.share > 100 ||
        ["outage","pair","burst"].some(key => typeof c[key] !== "boolean") ||
        (c.pair && (!c.outage || c.modules<2)) ||
        c.fast <= 0 || c.slow <= 0 || c.swap < 0 || c.deadline < 0 ||
        Object.values(c).some(v => typeof v !== "boolean" && !Number.isFinite(v))) {
      throw RangeError("Invalid simulation inputs");
    }
    const rng = random(c.seed);
    // The failed host has the last review GPU and last quick GPU, or two
    // shared GPU slots if the scenario allows loading either model anywhere.
    const partner = c.review ? c.modules - c.review - 1 : c.modules - 2;
    const workers = Array.from({length:c.modules}, (_,id) => ({
      id, ready:0, model: id >= c.modules - c.review ? 1 : 0,
      fail: c.outage && (id === c.modules - 1 || (c.pair && id === partner)), busy:0, changes:0
    }));
    const minutes = Array.from({length:60}, (_,i) => ({
      minute:i+1, arrivals:0, missed:0, lost:0, waiting:0
    }));
    const jobs = [];
    // Restart Poisson arrivals at each rate boundary. All scenarios with equal
    // arrival parameters see identical work, including when a job cannot start.
    for (let min=0; min<60; min++) {
      const rate = c.rpm * (c.burst && min >= 20 && min < 30 ? 3 : 1);
      if (!rate) continue;
      let t=min*60;
      while ((t += -Math.log(rng())*60/rate) < (min+1)*60) {
        const lane = Number(rng() < c.share/100);
        const input = [256, 1024, 2048][Math.floor(rng()*3)];
        const output = (lane ? 2 : 1) * [64, 128, 256][Math.floor(rng()*3)];
        const prep = 0.15 + input / (lane ? 800 : 1600);
        const speed = lane ? c.slow : c.fast;
        let winner = null;
        // For each compatible replica, find its first dispatch slot.
        // Ties favor the already-loaded model, then the lowest worker number.
        for (const w of workers) {
          if (c.review && w.model !== lane) continue;
          let at = Math.max(t, w.ready);
          if (w.fail && at >= 1200 && at < 2100 + c.swap) at = 2100 + c.swap;
          const change = w.model !== lane;
          if (!winner || at < winner.at || (at === winner.at && winner.change && !change)) {
            winner = {w, at, change};
          }
        }
        const {w, at, change} = winner;
        const job = {arrival:t, lane, input, output, wait:Math.min(c.deadline,at-t),
          state:"expired", ttft:null, complete:null, worker:null};
        if (at-t <= c.deadline) {
          const overhead = (change ? c.swap : 0) + prep;
          const end = at + overhead + output / speed;
          const interrupted = w.fail && at < 1200 && end > 1200;
          job.worker = w.id;
          job.state = interrupted ? "interrupted" : "done";
          w.ready = interrupted ? 2100 + c.swap : end;
          w.busy += Math.max(0, Math.min(interrupted ? 1200 : end, 3600) - at);
          if (!interrupted) {
            job.ttft = at-t + overhead + 1/speed;
            job.complete = end-t;
            w.model = lane;
            if (change) w.changes++;
          }
        }
        jobs.push(job);
        const bin = minutes[min];
        bin.arrivals++;
        if (job.state !== "done" || job.ttft > 10) bin.missed++;
        if (job.state !== "done") bin.lost++;
        for (let j=min; j<60 && (j+1)*60 < t+job.wait; j++) minutes[j].waiting++;
      }
    }
    function summary(set) {
      const done = set.filter(j=>j.state==="done");
      const good = done.filter(j=>j.ttft<=10).length;
      return {
        offered:set.length, done:done.length, good,
        expired:set.filter(j=>j.state==="expired").length,
        interrupted:set.filter(j=>j.state==="interrupted").length,
        within:set.length ? 100*good/set.length : null,
        p95:quantile(done.map(j=>j.ttft),.95),
        latency:quantile(done.map(j=>j.complete),.95)
      };
    }
    return {config:c, minutes, workers, jobs, total:summary(jobs),
      incident:summary(jobs.filter(j=>j.arrival>=1200 && j.arrival<2100)),
      lanes:[0,1].map(l=>summary(jobs.filter(j=>j.lane===l))),
      occupancy:100*workers.reduce((s,w)=>s+w.busy,0)/(3600*c.modules)};
  }

  function cost(config = {}) {
    const c = {...rates,...config};
    if (Object.values(c).some(x => !Number.isFinite(x) || x<0) ||
        c.years===0 || c.modules<1 || c.pue<1 || c.busy>100 || c.availability>100) {
      throw RangeError("Invalid cost assumptions");
    }
    const hours = 365*24/12;
    const productive = c.busy/100 * c.availability/100;
    const gpuHours = hours*c.modules*productive;
    const watts = c.hostW+c.modules*(c.idleW+(c.busyW-c.idleW)*productive);
    const energy = watts/1000*c.pue*hours;
    const power = energy*c.kwh;
    const capital = c.equipment/(12*c.years);
    const local = capital+c.monthly+c.storage+power;
    return {hours,gpuHours,watts,energy,power,capital,local,total:local+c.external,
      price:gpuHours>0 ? local/gpuHours : null};
  }

  function memory({model, sequences, context, bits, capacity}) {
    if (!["qwen","mistral"].includes(model) || ![4,8,16].includes(bits) ||
        !Number.isInteger(context) || context<1 || !Number.isInteger(sequences) ||
        sequences<1 || !Number.isFinite(capacity) || capacity<=0) {
      throw RangeError("Invalid memory assumptions");
    }
    const params = model==="qwen" ? 8.2 : 24;
    const layers = model==="qwen" ? 36 : 40;
    const weights = params * 1e9 * bits/8 / 2**30;
    const kv = 2*layers*8*128*2*sequences*context / 2**30;
    const headroom = capacity * 0.2;
    return {weights,kv,headroom,free:capacity-weights-kv-headroom};
  }

  function compare(base={}, repeats=30) {
    return profiles.map(p=>{
      const runs=Array.from({length:repeats},(_,i)=>simulate({...p.config,...base,seed:41+i}).total);
      const shares=runs.map(r=>r.within).filter(x=>x!==null);
      return {name:p.name, ...runs[0], p10:quantile(shares,.1), median:quantile(shares,.5), p90:quantile(shares,.9)};
    });
  }

  // A separate scheduling exercise. Atlas has a finite backlog at time zero.
  // Birch sends twelve short requests. No preemption, rejection or early expiry.
  function compareSharing(input={}) {
    const c={...sharing, ...input};
    for(const [key,lo,hi] of [["workers",1,4],["batches",1,32],["batchSeconds",1,90],
                              ["gap",1,30],["chunk",1,90],["overhead",0,10]]) {
      if(!Number.isInteger(c[key]) || c[key]<lo || c[key]>hi) {
        throw RangeError("Invalid scheduling assumptions");
      }
    }
    function schedule(policy) {
      const slots=Array(c.workers).fill(0);
      const events=[];
      const batch=[];
      const size=policy==="split" ? c.chunk : c.batchSeconds;
      for(let job=1; job<=c.batches; job++) {
        for(let offset=0;offset<c.batchSeconds;offset+=size){
          batch.push({project:"atlas",job,arrival:0,offset,
            work:Math.min(c.batchSeconds-offset,size),setup:offset ? c.overhead : 0});
        }
      }
      const tickets=Array.from({length:12},(_,index)=>({
        project:"birch", job:index+1, arrival:1+index*c.gap, work:2, setup:0
      }));
      let a=0,b=0,previous=null;
      while (a<batch.length || b<tickets.length) {
        const next=Math.min(...slots);
        const worker=slots.indexOf(next);
        const start=a<batch.length ? next : Math.max(next,tickets[b].arrival);
        const interactive=tickets[b] && tickets[b].arrival<=start &&
          (a===batch.length || (policy!=="fifo" && previous==="atlas"));
        const job=interactive ? tickets[b++] : batch[a++];
        const finish=start+job.setup+job.work;
        slots[worker]=finish;
        events.push({...job,worker,start,finish,wait:start-job.arrival});
        previous=job.project;
      }
      const waits=events.filter(e=>e.project==="birch").map(e=>e.wait);
      const atlas=events.filter(e=>e.project==="atlas");
      const setup=events.reduce((sum,e)=>sum+e.setup,0);
      return {policy, events, onTime:waits.filter(w=>w<=10).length, p95:quantile(waits,.95),
        atlasFinish:Math.max(...atlas.map(e=>e.finish)), setup,
        gpuSeconds:c.batches*c.batchSeconds+24+setup};
    }
    return {config:c, runs:["fifo","rotate","split"].map(schedule)};
  }

  const engine={simulate, cost, memory, compare, profiles, defaults, rates, sharing, compareSharing};
  if (typeof module!=="undefined" && module.exports) module.exports=engine;
  else root.Cluster=engine;
})(globalThis);
