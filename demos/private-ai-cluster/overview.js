const steps = [
  ["Alice submits a private ticket", document.querySelector("#stepText").textContent,"access","Read the access rules"],
  ["The service checks the skill","Atlas permits the triage skill on the quick route. The service checks the installed digest and reserves up to 16 demo credits. A reused request key cannot create a second charge.","skills","Inspect a skill"],
  ["One local replica takes the job","The worker sees a bounded system instruction and the ticket. It has no provider key, file access to other projects or route to the public internet in the target design.","layout","See the worker layout"],
  ["A valid label can still be wrong","The fixture returns HARDWARE for a stopped fan. The service checks the output against three allowed queue names. A person can correct a mistaken assignment before acting on it.","models","Review the model tests"],
  ["The service settles three credits","In this fixture the worker reports three output tokens at one credit each. The service releases 13 unused credits and records the decision without copying the ticket body. A private ticket cannot enter external review.","operations","Inspect the audit design"]
];
document.querySelectorAll("#stages button").forEach((button,i)=>button.addEventListener("click",()=>{
  document.querySelectorAll("#stages button").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
  const [title, text, anchor, label]=steps[i];
  document.getElementById("stepTitle").textContent=title;
  document.getElementById("stepText").textContent=text;
  const link=document.getElementById("stepLink");
  link.href="guide.html#"+anchor;
  link.textContent=label+" →";
}));
