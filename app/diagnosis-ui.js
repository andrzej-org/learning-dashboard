(()=>{"use strict";
const esc=v=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const arr=v=>Array.isArray(v)?v:[];
const label=v=>String(v??"").replaceAll("_"," ");
const date=v=>{if(!v)return "—";const s=String(v);const d=/^\\d{4}-\\d{2}-\\d{2}$/.test(s)?null:new Date(s);if(!d)return s.split("-").reverse().join("-");if(Number.isNaN(d.getTime()))return s;return new Intl.DateTimeFormat("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}).format(d);};
const style=document.createElement("style");
style.textContent=`
.diagnostic-summary{display:flex;align-items:center;justify-content:space-between;gap:18px;margin:0 0 22px;padding:20px 22px;border:1px solid var(--border,#e5e7eb);border-radius:18px;background:var(--panel,#fff)}
.diagnostic-summary h2{margin:4px 0 6px;font-size:1.15rem}.diagnostic-summary p{margin:0;color:var(--muted,#667085)}
.diagnostic-summary .diagnostic-date{font-weight:700;white-space:nowrap}.diagnostic-summary button{border:0;background:transparent;color:var(--accent,#6750a4);font:inherit;font-weight:700;cursor:pointer}
.diagnostic-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.diagnostic-card{padding:20px;border:1px solid var(--border,#e5e7eb);border-radius:16px;background:var(--panel,#fff);min-width:0}.diagnostic-card h3{margin:0 0 12px}.diagnostic-card p{line-height:1.55}.diagnostic-kpis{display:flex;gap:12px;flex-wrap:wrap;margin:14px 0}.diagnostic-kpi{padding:12px 14px;border-radius:12px;background:var(--surface,#f6f7fb);min-width:110px}.diagnostic-kpi b{display:block;font-size:1.25rem}.diagnostic-kpi small{color:var(--muted,#667085)}.diagnostic-list{margin:0;padding-left:20px}.diagnostic-list li{margin:7px 0;line-height:1.45}.diagnostic-area{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--border,#e5e7eb)}.diagnostic-area:last-child{border-bottom:0}.diagnostic-muted{color:var(--muted,#667085)}.diagnostic-empty{padding:18px;border:1px dashed var(--border,#d0d5dd);border-radius:12px;color:var(--muted,#667085);line-height:1.55}
@media(max-width:760px){.diagnostic-grid{grid-template-columns:1fr}.diagnostic-summary{align-items:flex-start;flex-direction:column}.diagnostic-summary .diagnostic-date{white-space:normal}}
`;
document.head.appendChild(style);
const nav=document.querySelector(".navigation");
if(nav&&!document.querySelector('[data-view="diagnosis"]')){
 const b=document.createElement("button");b.className="nav-link";b.dataset.view="diagnosis";b.innerHTML='<span class="nav-icon">◎</span>Diagnoza';nav.insertBefore(b,nav.querySelector('[data-view="start"]'));
 b.addEventListener("click",()=>window.setTimeout(()=>{const crumb=document.getElementById("breadcrumbCurrent");if(crumb)crumb.textContent="Diagnoza";},0));
}
const main=document.querySelector("main");
if(main&&!document.getElementById("view-diagnosis")){
 const section=document.createElement("section");section.className="view";section.id="view-diagnosis";
 section.innerHTML='<div class="view-heading"><div><div class="eyebrow">OCENA POCZĄTKOWA I POSTĘPY</div><h2>Diagnoza</h2><p>Wyniki zapisane podczas diagnozy dla wybranego programu.</p></div></div><div id="diagnosticDetails"></div>';
 const start=document.getElementById("view-start");main.insertBefore(section,start||null);
}
const dashboard=document.getElementById("view-dashboard");
if(dashboard&&!document.getElementById("diagnosticSummary")){
 const card=document.createElement("article");card.id="diagnosticSummary";card.className="diagnostic-summary";
 card.innerHTML='<div><div class="eyebrow">DIAGNOZA</div><h2 id="diagnosticSummaryTitle">Brak danych diagnozy</h2><p id="diagnosticSummaryText">Szczegóły pojawią się po zapisaniu diagnozy w STATE.json.</p></div><div><div class="diagnostic-date" id="diagnosticSummaryDate">Data: —</div><button type="button" id="diagnosticOpen">Zobacz szczegóły →</button></div>';
 dashboard.insertBefore(card,dashboard.firstChild);
 document.getElementById("diagnosticOpen").addEventListener("click",()=>document.querySelector('[data-view="diagnosis"]')?.click());
}
function render(state){
 if(!state)return;
 const d=state.diagnostic||{};
 const sectionLabels={vocabulary:"Słownictwo",reading:"Czytanie",languageFunctions:"Funkcje językowe",grammar:"Gramatyka",writing:"Pisanie"};
 const sectionAreas=d.summary?.completedSections&&typeof d.summary.completedSections==="object"?Object.entries(d.summary.completedSections).map(([id,value])=>({areaId:id,name:sectionLabels[id]||label(id),status:value?.status==="incomplete"?"in_progress":(value?.status||"completed"),score:value?.score,maxScore:value?.maxScore,note:value?.note||value?.source||null})): [];
 const storedAreas=arr(d.coverage?.areas||d.areas);
 const profileAreas=!storedAreas.length&&d.profiles&&typeof d.profiles==="object"?Object.entries(d.profiles).map(([id,value])=>({areaId:id,name:id.replace(/([A-Z])/g," $1").replace(/^./,c=>c.toUpperCase()),status:value===null||value===undefined?"not_assessed":(typeof value==="string"?value:(value.status||"assessed")),note:typeof value==="object"&&value?value.note||value.summary:null,score:typeof value==="object"&&value?value.score:null})): [];
 const areas=storedAreas.length?storedAreas:(sectionAreas.length?sectionAreas:profileAreas);
 const completed=d.coverage?.completedAreas!==null&&d.coverage?.completedAreas!==undefined&&Number.isFinite(Number(d.coverage.completedAreas))?Number(d.coverage.completedAreas):areas.filter(a=>["completed","complete","assessed"].includes(String(a.status||"").toLowerCase())).length;
 const total=d.coverage?.totalAreas!==null&&d.coverage?.totalAreas!==undefined&&Number.isFinite(Number(d.coverage.totalAreas))?Number(d.coverage.totalAreas):areas.length;
 const status=label(d.status||d.summary?.status||(d.summary?.completedSections?"in_progress":"brak danych"));
 const dateValue=d.completedAt||d.startedAt||state.updatedAt||state.lessons?.find(x=>x.type==="diagnostic")?.date||null;
 const summaryText=typeof d.summary==="string"?d.summary:(d.summary?.nextStep||d.summary?.note||null);
 const score=d.overallScore?.percentage??d.score?.percentage??d.percentage;
 const strengths=arr(d.strengths);
 const gaps=arr(d.gaps||d.difficulties||d.weaknesses);
 const recommendations=arr(d.recommendations);
 const history=arr(d.history||d.stages);
 const title=document.getElementById("diagnosticSummaryTitle");
 const summary=document.getElementById("diagnosticSummaryText");
 const dateNode=document.getElementById("diagnosticSummaryDate");
 if(title)title.textContent=d.status==="completed"?"Diagnoza zakończona":d.status==="in_progress"?"Diagnoza w trakcie":"Brak przeprowadzonej diagnozy";
 if(summary)summary.textContent=[total?("Obszary: "+completed+" z "+total):"Brak informacji o kompletności",score!==undefined&&score!==null?("Wynik: "+score+"%"):null,summaryText].filter(Boolean).join(" · ")||"Szczegóły pojawią się po zapisaniu diagnozy w STATE.json.";
 if(dateNode)dateNode.textContent="Data: "+date(dateValue);
 const list=(items)=>items.length?'<ul class="diagnostic-list">'+items.map(x=>'<li>'+esc(typeof x==="string"?x:(x.name||x.title||x.description||x.note||JSON.stringify(x)))+'</li>').join("")+'</ul>':'<p class="diagnostic-muted">Brak zapisanych danych.</p>';
 const detail=document.getElementById("diagnosticDetails");if(!detail)return;
 const kpis='<div class="diagnostic-kpis"><div class="diagnostic-kpi"><b>'+esc(status)+'</b><small>Status</small></div><div class="diagnostic-kpi"><b>'+esc(date(dateValue))+'</b><small>Data diagnozy</small></div><div class="diagnostic-kpi"><b>'+(total?esc(completed+" / "+total):"—")+'</b><small>Ukończone obszary</small></div><div class="diagnostic-kpi"><b>'+(score!==undefined&&score!==null?esc(score+"%"):"—")+'</b><small>Wynik ogólny</small></div></div>';
 const areaHtml=areas.length?areas.map(a=>'<div class="diagnostic-area"><span><b>'+esc(a.name||a.title||a.areaId||"Obszar")+'</b>'+(a.note?'<br><small class="diagnostic-muted">'+esc(a.note)+'</small>':"")+'</span><span>'+esc(label(a.status||"bez statusu"))+(a.score!==undefined&&a.score!==null?" · "+esc(a.score):"")+'</span></div>').join(""):'<p class="diagnostic-muted">Brak szczegółowego podziału na obszary. Starsze pliki STATE mogą zawierać tylko status i krótkie podsumowanie.</p>';
 detail.innerHTML=kpis+'<div class="diagnostic-grid"><article class="diagnostic-card"><h3>Zakres i kompletność</h3><p class="diagnostic-muted">Rozpoczęcie: '+esc(date(d.startedAt))+' · Zakończenie: '+esc(date(d.completedAt))+'</p>'+areaHtml+'</article><article class="diagnostic-card"><h3>Podsumowanie</h3><p>'+(summaryText?esc(summaryText):'<span class="diagnostic-muted">Brak zapisanego podsumowania.</span>')+'</p></article><article class="diagnostic-card"><h3>Mocne strony</h3>'+list(strengths)+'</article><article class="diagnostic-card"><h3>Trudności i luki</h3>'+list(gaps)+'</article><article class="diagnostic-card"><h3>Zalecenia</h3>'+list(recommendations)+'</article><article class="diagnostic-card"><h3>Historia etapów diagnozy</h3>'+(history.length?'<ul class="diagnostic-list">'+history.map(h=>'<li><b>'+esc(h.name||h.title||h.stage||"Etap")+'</b> · '+esc(date(h.completedAt||h.date||h.startedAt))+(h.summary?" — "+esc(h.summary):"")+'</li>').join("")+'</ul>':'<p class="diagnostic-muted">Brak historii etapów.</p>')+'</article></div>';
}
function hook(){
 const core=window.DashboardCore;
 if(!core||typeof core.programProgress!=="function")return false;
 if(core.programProgress.__diagnosticHook)return true;
 const original=core.programProgress;
 const wrapped=function(state){try{window.dispatchEvent(new CustomEvent("learning-state-loaded",{detail:state}));}catch(_){}return original.apply(this,arguments);};
 wrapped.__diagnosticHook=true;core.programProgress=wrapped;return true;
}
window.addEventListener("learning-state-loaded",e=>render(e.detail));
hook();
})();
