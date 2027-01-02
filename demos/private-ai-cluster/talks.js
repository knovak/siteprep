const $=id=>document.getElementById(id);
let selected, current=0;
const decks=window.Briefings;
$("choices").innerHTML=decks.map(t=>`
<a href="#${t.key}/1"><div class="tag"><span>${t.minutes} min</span><span>${t.slides.length+1} slides</span></div>
<div><small>${t.audience}</small><h2>${t.title}</h2><p>${t.intro}</p></div><span>→</span></a>`).join("");
function format(t,x,i){
 if(!i) return `<section class="frame title-slide"><div><p>${t.audience}</p><h2>${t.title}</h2><p>${t.subtitle}</p></div><img src="assets/${t.key==="household"?"home":"rack"}.jpg" width="1254" height="1254" alt="${t.key==="household"?"Illustration of a workstation with one GPU and an external backup drive":"Illustration of a server rack with four compute modules"}"></section>`;
 const pair=x.pair?`<div class="pair">${x.pair.map(([a,b])=>`<div><h3>${a}</h3><p>${b}</p></div>`).join("")}</div>`:"";
 const value=x.number?`<div class="pair money"><div><strong>${x.number}</strong><b>${x.label}</b></div><p>${x.detail}</p></div>`:"";
 const quote=x.quote?`<div class="quote"><strong>${x.quote}</strong><p>${x.detail}</p></div>`:"";
 const table=x.table?`<div class="table-scroll"><table class="${x.numeric?"numeric":""}"><thead><tr>${x.table[0].map((v,j)=>`<th style="width:${100*x.widths[j]/1136}%">${v}</th>`).join("")}</tr></thead><tbody>${x.table.slice(1).map(r=>`<tr>${r.map(v=>"<td>"+v+"</td>").join("")}</tr>`).join("")}</tbody></table></div>`:"";
 const rows=x.table?`<div class="small-table">${x.table.slice(1).map(r=>
  `<div><h3>${r[0]}</h3><dl>${r.slice(1).map((v,j)=>`<dt>${x.table[0][j+1]}</dt><dd>${v}</dd>`).join("")}</dl></div>`).join("")}</div>`:"";
 return `<section class="frame"><div><h2>${x.title}</h2><p class="subtitle">${x.intro}</p></div>${pair}${value}${quote}${table}${rows}
 <div class="takeaway">${x.after||""}</div><small>${x.foot||""}</small><span class="slide-num">${i+1}</span></section>`;
}
function show(){
 if(location.hash==="#main"&&selected) return;
 const previous=selected;
 const [key,n]=location.hash.slice(1).split("/");
 selected=decks.find(t=>t.key===key);
 $("talks").hidden=!!selected;
 $("player").hidden=!selected;
 if(!selected){
  if(document.fullscreenElement)document.exitFullscreen();
  if(previous) document.querySelector(`#choices a[href="#${previous.key}/1"]`).focus();
  return;
 }
 $("playing").textContent=selected.title;
 if(selected!==previous) $("playing").focus({preventScroll:true});
 current=Math.max(0,Math.min(selected.slides.length,(parseInt(n,10)||1)-1));
 const x=selected.slides[current-1];
 $("screen").innerHTML=[null,...selected.slides].map((s,i)=>i===current?format(selected,s,i):'<div class="printonly">'+format(selected,s,i)+'</div>').join("");
 $("prev").disabled=current===0;
 $("next").textContent=current===selected.slides.length?"Finish":"Next →";
 $("count").textContent=(current+1)+" / "+(selected.slides.length+1);
 $("notes").innerHTML="<h2>Presenter notes</h2><p>"+(x?x.note:selected.intro)+'</p><a href="guide.html#'+(x?x.ref:selected.key==="household"?"home":"survey")+'">Open the relevant chapter →</a>';
 if(document.fullscreenElement) $("player").scrollTop=0;
 else window.scrollTo(0,0);
}
function go(i){
 if(!selected||i<0)return;
 location.hash=i>selected.slides.length?"all":selected.key+"/"+(i+1);
}
$("prev").onclick=()=>go(current-1);
$("next").onclick=()=>go(current+1);
$("notesButton").onclick=()=>{
 $("notes").hidden=!$("notes").hidden;
 $("notesButton").setAttribute("aria-expanded",String(!$("notes").hidden));
 $("notesButton").textContent=$("notes").hidden?"Show notes":"Hide notes";
};
$("print").onclick=()=>window.print();
if (!document.fullscreenEnabled) $("full").hidden=true;
$("full").onclick=async ()=>{
 if (document.fullscreenElement) await document.exitFullscreen();
 else await $("player").requestFullscreen();
};
document.addEventListener("fullscreenchange",()=>$("full").textContent=document.fullscreenElement?"Exit full screen":"Full screen");
window.addEventListener("keydown",e=>{
 if (!selected||e.ctrlKey||e.altKey||e.metaKey)return;
 if(["ArrowRight","ArrowLeft","Home","End"].includes(e.key))e.preventDefault();
 if(e.key==="ArrowRight")go(current+1);
 if(e.key==="ArrowLeft")go(current-1);
 if(e.key==="Home")go(0);
 if(e.key==="End")go(selected.slides.length);
 if(e.key==="Escape"&&!document.fullscreenElement)location.hash="all";
});
window.addEventListener("hashchange",show);
show();
