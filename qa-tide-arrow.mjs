import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {execFileSync, spawn} from 'node:child_process';
import {mkdir, readFile, writeFile, symlink} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {chromium} from 'playwright';

const base = 'b4432b5d193a2fd230eda3ee1374b4133a663fc9';
const work = 'initiatives/tide-here/work';
const tmp = process.env.RUNNER_TEMP + '/tide-arrow-comparison';
await mkdir(tmp, {recursive:true});
execFileSync('bash', ['-o','pipefail','-c','git archive "$1" "$2" | tar -x -C "$3"', 'qa', base, work, tmp]);
const roots = {base:join(tmp, work), candidate:resolve(work)};
let inputs = 'source modules';
try {
  execFileSync('npm', ['ci', '--no-audit','--no-fund','--fetch-retries=0'], {cwd:roots.candidate, stdio:'inherit'});
  await symlink(join(roots.candidate,'node_modules'), join(roots.base,'node_modules'), 'dir');
  for (const root of Object.values(roots)) execFileSync('npm',['run','stage:static'],{cwd:root,stdio:'inherit'});
  for (const key of Object.keys(roots)) roots[key]=join(roots[key],'site-public');
  inputs = 'production build';
} catch { console.log('Using the unbundled browser entry points for both versions.'); }
let springTideSample = false;
const server = createServer(async(req,res)=>{
  try {
    const url = new URL(req.url,'http://localhost');
    const [,version,...parts] = url.pathname.split('/');
    if (Object.hasOwn(roots,version) && parts.length && !parts.includes('..')) {
      const path=join(roots[version],...parts);
      let data=await readFile(path);
      if(springTideSample && parts.join('/')==='phase-0/fixtures/noaa-seattle-hilo.json'){
        const json=JSON.parse(data);
        const heights=['3.800','-0.900','3.600','2.300','3.400','-0.300','3.050'];
        json.predictions.forEach((event,i)=>{event.v=heights[i]??event.v;});
        data=Buffer.from(JSON.stringify(json));
      }
      const type=path.endsWith('.mjs')?'text/javascript':path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'application/json';
      res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});res.end(data);return;
    }
    res.writeHead(404);res.end();
  } catch { res.writeHead(404);res.end(); }
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const url=(v)=>'http://127.0.0.1:'+server.address().port+'/'+v+'/phase-6/index.html?fixture=1';
const browser=await chromium.launch();
const samples={base:[],candidate:[]};
const viewport={width:490,height:900};
async function sample(version) {
  const context=await browser.newContext({viewport});
  try {
    const page=await context.newPage();
    let release;
    const held=new Promise(resolve=>{release=resolve;});
    await page.route(/phase-15\/fixtures\/noaa-.*hilo/,async route=>{await held; await route.abort().catch(()=>{});});
    await page.addInitScript(()=>{
      window.firstArrowFrame=new Promise(resolve=>{
        const observer=new MutationObserver(()=>{
          const arrow=document.querySelector('#result:not([hidden]) .current .tide-arrow-outline');
          if (!arrow) return;
          observer.disconnect();
          requestAnimationFrame(()=>setTimeout(()=>resolve(performance.now()),0));
        });
        observer.observe(document,{subtree:true,childList:true,attributes:true});
      });
    });
    try {
      await page.goto(url(version),{waitUntil:'domcontentloaded'});
      await page.waitForSelector('.current .tide-arrow-outline');
      const ms=await page.evaluate(()=>window.firstArrowFrame);
      assert.ok(ms>0);
      if(version==='candidate') assert.match(await page.locator('.tide-indicator').getAttribute('aria-label'),/Arrow centered/);
      return ms;
    } finally {release();}
  } finally {await context.close();}
}

try {
  for(let i=0;i<26;i++){
    for(const version of (i%2 ? ['candidate','base'] : ['base','candidate'])){
      const ms=await sample(version);
      if(i>=2)samples[version].push(ms);
    }
  }
  const summary={};
  for(const [version,values] of Object.entries(samples)){
    const s=[...values].sort((a,b)=>a-b);
    summary[version]={medianMs:(s[11]+s[12])/2,p90Ms:s[Math.ceil(.9*s.length)-1],runs:s.length};
  }
  const report={inputs,summary,samples,viewport,annual:'withheld until after first frame'};
  console.log('TIDE_TIMING '+JSON.stringify(report));
  await mkdir('playwright-report',{recursive:true});
  await mkdir('screenshots',{recursive:true});
  await writeFile('playwright-report/tide-timing.json',JSON.stringify(report,null,2));
  springTideSample=true;
  const ready='.current .tide-indicator[aria-label*="top edge marks the highest 10%"]';
  const cli=spawn('npm',['run','screenshot','--','--viewport-size','490,900','--wait-for-selector',ready,url('candidate'),'screenshots/tide-here-annual-page.png'],{stdio:'inherit'});
  assert.equal(await new Promise(resolve=>cli.on('close',resolve)),0);
  await writeFile('playwright-report/tide-here-decile-page.png',await readFile('screenshots/tide-here-annual-page.png'));
  const page=await browser.newPage({viewport});
  await page.goto(url('candidate'));
  await page.waitForSelector(ready);
  const png=await page.locator('.day-card.current').screenshot({path:'screenshots/tide-here-annual-arrow.png'});
  await writeFile('playwright-report/tide-here-annual-arrow.png',png);
  const image=png.toString('base64').match(/.{1,3000}/g);
  image.forEach((chunk,i)=>console.log('TIDE_CARD_PNG_'+i+' '+chunk));
  console.log('TIDE_CARD_CHUNKS '+image.length);
} finally {await browser.close();server.closeAllConnections();server.close();}
execFileSync('node',['node_modules/@playwright/test/cli.js','test','--config',work+'/phase-6/playwright.config.mjs','--workers=2'],{stdio:'inherit'});
