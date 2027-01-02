const jump = document.getElementById("jump");
const anchors = Array.from(document.querySelectorAll(".guide-nav a"));
const articles = Array.from(document.querySelectorAll(".leaf"));
let last;
function indicate() {
  const inset=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
  const extra=parseFloat(getComputedStyle(articles[0]).scrollMarginTop)||0;
  const current = articles.filter(el => el.getBoundingClientRect().top <= inset+extra+8).pop() || articles[0];
  if (current.dataset.chapter === last) return;
  last = current.dataset.chapter;
  anchors.forEach(a => {
    if (a.hash === "#"+last) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  });
  jump.value = last;
  const match=anchors.find(a=>a.getAttribute("aria-current"));
  if(match){
    const nav=match.parentElement;
    const box=match.getBoundingClientRect(), bounds=nav.getBoundingClientRect();
    if(box.top<bounds.top||box.bottom>bounds.bottom){
      nav.scrollTop+=box.top-bounds.top-25;
    }
  }
}
jump.onchange = () => {location.hash=jump.value;document.getElementById(jump.value).scrollIntoView();};
const regions=document.querySelectorAll(".leaf pre,.leaf .table-scroll");
function makeScrollable() {
  for(const el of regions){
    if(el.scrollWidth > el.clientWidth+1) el.tabIndex=0;
    else el.removeAttribute("tabindex");
  }
}
window.addEventListener("scroll", indicate,{passive:true});
window.addEventListener("resize",makeScrollable);
window.addEventListener("resize",indicate);
document.fonts.ready.then(()=>{makeScrollable();indicate();});
indicate();
