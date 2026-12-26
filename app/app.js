(()=>{"use strict";
const $=id=>document.getElementById(id);
let state=null;
let profile=null;
let programMarkdown=null;
let programStates=new Map();
let folderFiles=new Map();
let githubToken=null;
let activeProgramTab="goals";
const arr=x=>Array.isArray(x)?x:[];
const esc=x=>String(x??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const titleCase=x=>String(x??"—").replace(/(^|[-_\s])([a-ząćęłńóśźż])/g,(m,a,b)=>a+b.toLocaleUpperCase("pl-PL"));
const label=x=>String(x??"—").replaceAll("_"," ");
function dateTimeMarkup(value){
 if(value===null||value===undefined||value==="")return "";
 const raw=String(value);
 const dateOnly=/^\\d{4}-\\d{2}-\\d{2}$/.test(raw);
 const d=dateOnly?null:new Date(raw);
 if(!dateOnly&&Number.isNaN(d.getTime()))return '<span class="date-value">'+esc(raw)+'</span>';
 let day,month,year,time="";
 if(dateOnly){[year,month,day]=raw.split("-");}
 else{
  const parts=new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"2-digit",year:"numeric"}).formatToParts(d);
  const part=t=>parts.find(p=>p.type===t)?.value||"";
  day=part("day");month=part("month");year=part("year");
  time=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(d);
 }
 return '<span class="date-value">'+day+'-'+month+'-'+year+'</span>'+(time?' <span class="time-value">'+time+'</span>':"");
}

const programGroups={
 goals:s=>/^1\.|^2\./.test(s),
 map:s=>/^3\./.test(s),
 learning:s=>/^([4-7])\./.test(s),
 exam:s=>/^([8-9]|10)\./.test(s),
 extra:s=>!/^([1-9]|10)\./.test(s)
};
function inlineMd(s){
 return esc(s).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/\*(.+?)\*/g,"<em>$1</em>").replace(/`([^`]+)`/g,"<code>$1</code>");
}
function markdownBlocks(src){
 const lines=src.replace(/\r/g,"").split("\n"),out=[];
 let para=[],listType=null,listItems=[],tableRows=[];
 const flushPara=()=>{if(para.length){out.push("<p>"+inlineMd(para.join(" "))+"</p>");para=[];}};
 const flushList=()=>{if(listItems.length){out.push("<"+listType+">"+listItems.map(x=>"<li>"+inlineMd(x)+"</li>").join("")+"</"+listType+">");listItems=[];listType=null;}};
 const flushTable=()=>{if(tableRows.length){const rows=tableRows.filter(r=>!/^\|?\s*:?-{3,}/.test(r));if(rows.length){const cells=r=>r.trim().replace(/^\||\|$/g,"").split("|").map(x=>x.trim());const head=cells(rows[0]);out.push("<table><thead><tr>"+head.map(x=>"<th>"+inlineMd(x)+"</th>").join("")+"</tr></thead><tbody>"+rows.slice(1).map(r=>"<tr>"+cells(r).map(x=>"<td>"+inlineMd(x)+"</td>").join("")+"</tr>").join("")+"</tbody></table>");}tableRows=[];}};
 for(const line of lines){
  const t=line.trim();
  if(!t){flushPara();flushList();flushTable();continue;}
  if(/^\|.*\|$/.test(t)){flushPara();flushList();tableRows.push(t);continue;}
  flushTable();
  const heading=t.match(/^(#{1,4})\s+(.+)$/);
  if(heading){flushPara();flushList();const level=heading[1].length;out.push("<h"+level+">"+inlineMd(heading[2])+"</h"+level+">");continue;}
  if(/^---+$/.test(t)){flushPara();flushList();out.push("<hr>");continue;}
  if(/^>\s?/.test(t)){flushPara();flushList();out.push("<blockquote>"+inlineMd(t.replace(/^>\s?/,""))+"</blockquote>");continue;}
  const li=t.match(/^([-*]|\d+\.)\s+(.+)$/);
  if(li){flushPara();const typ=/^\d/.test(li[1])?"ol":"ul";if(listType&&listType!==typ)flushList();listType=typ;listItems.push(li[2]);continue;}
  flushList();para.push(t);
 }
 flushPara();flushList();flushTable();return out.join("");
}
function renderProgramTab(tab){
 activeProgramTab=tab;
 document.querySelectorAll("[data-program-tab]").forEach(b=>b.classList.toggle("active",b.dataset.programTab===tab));
 const target=$("programContent");
 if(!programMarkdown){target.innerHTML='<div class="program-empty"><span>📘</span><h3>Wczytaj dokument PROGRAM.md</h3><p>Użyj przycisku „Wczytaj PROGRAM.md” w górnym pasku.</p></div>';return;}
 const chunks=programMarkdown.split(/(?=^##\s)/m);
 const selected=chunks.filter((chunk,i)=>{
  if(i===0)return tab==="goals";
  const heading=(chunk.match(/^##\s+(.+)$/m)||[])[1]||"";
  return (programGroups[tab]||programGroups.extra)(heading);
 });
 const title={goals:"Cele i organizacja nauki",map:"Mapa programu i zakres materiału",learning:"Diagnoza, lekcje, ocena i powtórki",exam:"Egzamin ósmoklasisty",extra:"Dodatkowe informacje i architektura"}[tab];
 target.innerHTML='<div class="program-content"><h2>'+title+'</h2>'+selected.map(markdownBlocks).join("")+'</div>';
}
async function loadProgramText(text,source){
 if(!text||!text.trim())throw Error("Plik PROGRAM.md jest pusty.");
 programMarkdown=text;
 $("programSourceStatus").textContent="Źródło: "+source+" · dokument załadowany";
 renderProgramTab(activeProgramTab);
 show("Wczytano opis programu.","success");
}
function ensureProgramLoaded(){
 const subject=state?.subjectId||"english";
 const program=state?.programId;
 const docs=window.PROGRAM_DOCS||{};
 const doc=docs[subject]?.[program];
 if(doc && !programMarkdown){
  programMarkdown=doc;
  $("programSourceStatus").textContent="Źródło: biblioteka programu w aplikacji · dokument załadowany";
 }
 if(programMarkdown)renderProgramTab(activeProgramTab);
}
function valid(x){
 if(!x||x.schemaVersion!==2)throw Error("Oczekiwano STATE w wersji schematu 2.");
 if(!x.programId||x.curriculum?.programId!==x.programId)throw Error("Brak zgodnego identyfikatora programu.");
 for(const k of ["topics","lessons","reviews","competencies","errorLog","assessments"])if(!Array.isArray(x[k]))throw Error("Nieprawidłowe pole: "+k);
 return x;
}
function item(title,meta,badge="",status="",metaHtml=false){
 return '<div class="item"><div class="item-main"><b>'+esc(title)+'</b><small>'+(metaHtml?(meta||""):esc(meta||""))+'</small></div>'+(badge?'<span class="pill '+esc(status)+'">'+esc(badge)+'</span>':"")+'</div>';
}
function setList(id,html,empty){$(id).innerHTML=html||'<p class="empty">'+empty+'</p>';}
function progressMarkup(value,extraClass=""){
 const pct=Math.max(0,Math.min(100,Math.round(Number(value)||0)));
 return '<div class="topic-progress '+extraClass+'"><div class="topic-progress-labels"><span>'+pct+'% zrealizowano</span><span>'+(100-pct)+'% pozostało</span></div><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><span style="width:'+pct+'%"></span></div></div>';
}
async function programInfo(){
 const fallback={name:state.programName||state.programId,displayName:state.programName||state.programId,description:""};
 const cat=(window.PROGRAM_CATALOG||{})[state.subjectId];
 const p=arr(cat?.programs).find(x=>x.id===state.programId);
 return p||fallback;
}
async function render(){
 const p=await programInfo(),topics=arr(state.topics),lessons=arr(state.lessons),reviews=arr(state.reviews);
 const completedLessons=window.DashboardCore.completedLessons(state);
 const activeReviews=window.DashboardCore.pendingReviews(state);
 const profileMatches=!profile||!profile.learnerId||profile.learnerId===state.learnerId;
 const learnerDisplayName=profileMatches?(profile?.displayName||state.learnerName||state.learnerId||"Nieznany uczeń"):(state.learnerName||state.learnerId||"Nieznany uczeń");
 $("learnerName").textContent=learnerDisplayName;
 $("learnerProgram").textContent=p.displayName||p.name||state.programName||state.programId;
 $("learnerSubject").textContent=(state.subjectName||state.subjectId||"")+(profile&&!profileMatches?" · Profil dotyczy innego ucznia — pominięto":"");
 $("lessonsCount").textContent=completedLessons.length;
 $("updatedAt").innerHTML=state.updatedAt?"Aktualizacja: "+dateTimeMarkup(state.updatedAt):"";
 $("mastered").textContent=topics.filter(t=>t.status==="mastered").length;
 $("navReviews").textContent=activeReviews.length;
 const progressModel=window.DashboardCore.programProgress(state);
 const masteredCount=progressModel.completed;
 const completion=progressModel.percent;
 $("progressStat").textContent=completion+"%"; $("overallProgress").style.width=completion+"%"; $("progressBreakdown").innerHTML="<span>"+completion+"% zrealizowano</span><span>"+(100-completion)+"% pozostało</span>"; $("progressCaption").textContent=masteredCount+" z "+topics.length+" tematów opanowanych";
 $("reviewsCount").textContent=activeReviews.length;
 const scores=completedLessons.map(l=>Number(l.score?.percentage??l.result?.percentage??l.scorePercentage)).filter(Number.isFinite);
 $("average").textContent=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length)+"%":"—";
 $("programName").textContent=p.displayName||p.name||state.programId;
 $("programId").textContent=state.programId;
 $("programDescription").textContent=p.description||"";
 $("programStatus").textContent=label(state.programStatus);
 const cp=state.currentPlan||{};
 $("plan").textContent=cp.reason||cp.nextRecommendedAction||"Brak zapisanej rekomendacji.";
 $("nextType").textContent=label(cp.nextLessonType||"rekomendacja").toLocaleUpperCase("pl-PL");
 $("planDetails").innerHTML=[cp.nextLessonType&&("Typ lekcji: "+esc(label(cp.nextLessonType))),cp.currentModuleId&&("Moduł: "+esc(label(cp.currentModuleId))),cp.targetDate&&("Termin: "+dateTimeMarkup(cp.targetDate))].filter(Boolean).join(" · ");
 setList("topicPreview",topics.slice(0,4).map(t=>{ const pct=Number(t.progressPercentage??t.progress??NaN); const value=window.DashboardCore.topicProgress(t); return '<div class="item"><div class="item-main"><b>'+esc(t.name||t.title||t.topicId)+'</b>'+progressMarkup(value)+'</div><small>'+esc(label(t.status))+'</small></div>'; }).join(""),"Brak zarejestrowanych tematów.");
 setList("topics",topics.map(t=>{
  const progress=Number(t.progressPercentage??t.progress??NaN);
  const pct=Number.isFinite(progress)?window.DashboardCore.topicProgress(t):-1;
  return '<div class="item"><div class="item-main"><b>'+esc(t.name||t.title||t.topicId)+'</b><small>'+esc(t.moduleName||t.moduleId||"")+'</small>'+(pct>=0?progressMarkup(pct):"")+'</div><span class="pill '+esc(t.status)+'">'+esc(label(t.status))+'</span></div>';
 }).join(""),"Brak zarejestrowanych tematów.");
 setList("recentLessons",completedLessons.slice(-3).reverse().map(l=>item(l.title||l.lessonId||"Lekcja",[dateTimeMarkup(l.date||l.completedAt),l.type&&esc(label(l.type))].filter(Boolean).join(" · "),l.score?.percentage!=null?l.score.percentage+"%":"", "", true)).join(""),"Brak zapisanych lekcji.");
 setList("history",lessons.slice(-20).reverse().map(l=>item(l.title||l.lessonId||"Lekcja",[dateTimeMarkup(l.date||l.completedAt),l.type&&esc(label(l.type)),l.score?.percentage!=null?l.score.percentage+"%":""].filter(Boolean).join(" · "),l.status?label(l.status):"", "", true)).join(""),"Brak zapisanych lekcji.");
 $("reviewSummary").textContent=activeReviews.length?activeReviews.length+" otwartych":"";
 setList("reviews",activeReviews.slice().sort((a,b)=>String(a.dueAt||"").localeCompare(String(b.dueAt||""))).map(r=>item(r.topicName||r.title||r.topicId||"Powtórka",[r.dueAt&&("Termin: "+dateTimeMarkup(r.dueAt)),r.priority&&("Priorytet: "+esc(label(r.priority))),r.lastResult&&("Ostatni wynik: "+esc(label(r.lastResult)))].filter(Boolean).join(" · "),label(r.status||"zaplanowana"),"",true)).join(""),"Brak zaplanowanych powtórek.");
 const errorItems=[];
 arr(state.errorLog).forEach(er=>{
  const meta=[
   (er.date||er.createdAt)&&dateTimeMarkup(er.date||er.createdAt),
   (er.topicName||er.topicId)&&esc(er.topicName||er.topicId),
   er.initialAnswer&&("Twoja odpowiedź: "+esc(er.initialAnswer)),
   er.correction&&("Poprawka: "+esc(er.correction)),
   er.notes&&(Array.isArray(er.notes)?er.notes.join(" "):er.notes)&&("Uwagi: "+esc(Array.isArray(er.notes)?er.notes.join(" "):er.notes))
  ].filter(Boolean).join(" · ");
  errorItems.push(item(er.description||er.error||er.category||"Błąd",meta,er.category?label(er.category):"","",true));
 });
 arr(state.lessons).forEach(lesson=>{
  const results=lesson.results||{};
  [...arr(results.tasks),...arr(results.examples)].forEach(task=>{
   const outcome=String(task.result||"").toLowerCase();
   const original=task.initialAnswer??task.answer??"";
   const corrected=task.finalAnswer??task.correctedAnswer??task.correction??"";
   const needsReview=Boolean((task.initialAnswer&&corrected)||/partially|incorrect|wrong|error|corrected_after_feedback|correct_after_feedback/.test(outcome));
   if(!needsReview)return;
   const notes=Array.isArray(task.notes)?task.notes.join(" "):(task.notes||"");
   const meta=[
    (lesson.completedAt||lesson.date)&&dateTimeMarkup(lesson.completedAt||lesson.date),
    original&&("Twoja odpowiedź: "+esc(original)),
    corrected&&("Poprawka: "+esc(corrected)),
    notes&&("Uwagi: "+esc(notes))
   ].filter(Boolean).join(" · ");
   errorItems.push(item(task.prompt||task.question||"Zadanie wymagające poprawy",meta,task.result?label(task.result):"","",true));
  });
 });
 setList("errors",errorItems.slice(-30).reverse().join(""),"Brak zapisanych błędów ani zadań wymagających poprawy.");
 setList("competencies",arr(state.competencies).map(c=>item(c.name||c.title||c.competencyId,[c.description||"",c.confidence&&("Pewność: "+label(c.confidence))].filter(Boolean).join(" · "),label(c.status||c.level||""))).join(""),"Brak danych o kompetencjach.");
 setList("assessments",arr(state.assessments).slice(-8).reverse().map(a=>item(a.title||a.name||a.assessmentId||"Test",[dateTimeMarkup(a.date||a.completedAt),a.type&&esc(label(a.type))].filter(Boolean).join(" · "),a.score?.percentage!=null?a.score.percentage+"%":(a.percentage!=null?a.percentage+"%":label(a.status||"")),"",true)).join(""),"Brak zapisanych testów i ocen.");
 $("export").disabled=false;
}
function load(x,source){
 state=valid(x);
 window.dispatchEvent(new CustomEvent("learning-state-loaded",{detail:state}));
 ensureProgramLoaded();
 render().catch(err=>show("Nie udało się wyświetlić danych: "+err.message,"error"));
 show("Wczytano "+source+".","success");
}
function show(message,kind=""){const n=$("notice");n.textContent=message;n.className="notice"+(kind?" "+kind:"");}
function clearDashboard(){
 $("learnerName").textContent="Nie wczytano danych ucznia";
 $("learnerProgram").textContent="—";$("learnerSubject").textContent="Wczytaj PROFILE.json i dane programu.";
 $("lessonsCount").textContent="0";$("updatedAt").textContent="";$("mastered").textContent="0";
 $("progressStat").textContent="—";$("overallProgress").style.width="0%";
 $("progressBreakdown").innerHTML="<span>— zrealizowano</span><span>— pozostało</span>";
 $("progressCaption").textContent="Postęp w programie";$("reviewsCount").textContent="0";
 $("average").textContent="—";$("programName").textContent="—";$("programId").textContent="";
 $("programDescription").textContent="";$("programStatus").textContent="—";
 $("plan").textContent="Brak wczytanych danych."; $("planDetails").textContent="";
 for(const id of ["topicPreview","topics","recentLessons","history","reviews","errors","competencies","assessments"])
  setList(id,"", "Wczytaj dane ucznia.");
 $("export").disabled=true;
}
function activePrograms(){
 return arr(profile?.programs)
  .filter(p=>p&&p.status!=="inactive")
  .map(p=>({
   ...p,
   // Backward compatibility: older PROFILE files did not declare statePath.
   statePath:p.statePath||(p.subjectId&&p.programId
    ? "subjects/"+encodeURIComponent(p.subjectId)+"/programs/"+encodeURIComponent(p.programId)+"/STATE.json"
    : "")
  }));
}
function programKey(p){return String(p.subjectId||"")+"/"+String(p.programId||"");}
function programLabel(p,x){return (x.subjectName||p.subjectId||"") + " — " + (x.programName||x.programId||p.programId);}
function updateProgramSelector(){
 const select=$("programSelector");if(!select)return;
 const loaded=[...programStates.entries()];
 select.innerHTML=loaded.map(([key,entry])=>'<option value="'+esc(key)+'">'+esc(programLabel(entry.config,entry.state))+'</option>').join("");
 select.disabled=loaded.length<2;
 select.hidden=loaded.length===0;
 if(loaded.length)select.value=loaded.some(([key,e])=>e.config.isDefault&&key===select.value)?select.value:(loaded.find(([,e])=>e.config.isDefault)?.[0]||loaded[0][0]);
}
async function loadProgramCollection(reader,source){
 const configs=activePrograms();
 if(!configs.length)throw Error("PROFILE.json nie zawiera żadnego aktywnego programu. Sprawdź tablicę programs i status wpisów.");
 const invalidConfigs=configs.filter(p=>!p.subjectId||!p.programId||!p.statePath);
 if(invalidConfigs.length)throw Error("Nie można ustalić ścieżki STATE dla programu w PROFILE.json. Każdy aktywny wpis musi zawierać subjectId i programId; statePath jest opcjonalny i może zostać wyliczony ze standardowej struktury repozytorium.");
 const outcomes=await Promise.all(configs.map(async config=>{
  try{
   const raw=await reader(config.statePath);
   const parsed=valid(typeof raw==="string"?JSON.parse(raw):raw);
   if(profile.learnerId&&parsed.learnerId!==profile.learnerId)throw Error("learnerId w STATE nie zgadza się z PROFILE.");
   if(config.subjectId&&parsed.subjectId!==config.subjectId)throw Error("subjectId w STATE nie zgadza się z wpisem programu.");
   if(config.programId&&parsed.programId!==config.programId)throw Error("programId w STATE nie zgadza się z wpisem programu.");
   return {key:programKey(config),entry:{config,state:parsed}};
  }catch(error){return {key:programKey(config),error:error.message};}
 }));
 programStates=new Map(outcomes.filter(x=>x.entry).map(x=>[x.key,x.entry]));
 updateProgramSelector();
 const failures=outcomes.filter(x=>x.error);
 if(!programStates.size){
  state=null;clearDashboard();
  show("Nie udało się wczytać żadnego STATE. "+failures.map(x=>x.key+": "+x.error).join(" | "),"error");
  return;
 }
 const preferred=outcomes.find(x=>x.entry&&x.entry.config.isDefault)?.key||programStates.keys().next().value;
 activateProgram(preferred);
 const summary="Wczytano "+programStates.size+" z "+configs.length+" programów z "+source+".";
 show(failures.length?summary+" Braki: "+failures.map(x=>x.key+": "+x.error).join(" | "):summary,failures.length?"error":"success");
}
function activateProgram(key){
 const entry=programStates.get(key);if(!entry)return;
 state=entry.state;window.dispatchEvent(new CustomEvent("learning-state-loaded",{detail:state}));programMarkdown=null;ensureProgramLoaded();
 render().catch(err=>show("Nie udało się wyświetlić danych: "+err.message,"error"));
 const selector=$("programSelector");if(selector)selector.value=key;
}
async function loadLocalFolder(){
 if(!folderFiles.size)throw Error("Nie wybrano folderu repozytorium ucznia.");
 const profileFile=folderFiles.get("PROFILE.json");
 if(profileFile)profile=validateProfile(JSON.parse(await profileFile.text()));
 if(!profile)throw Error("W wybranym folderze brakuje PROFILE.json.");
 $("githubRepoInput").value=profile.dataRepository||profile.repository||("andrzej-org/learning-data-"+profile.learnerId);
 updateProgramSelector();
 await loadProgramCollection(async path=>{
  const normalized=String(path).replace(/^\/+|\+$/g,"");
  const file=folderFiles.get(normalized);
  if(!file)throw Error("Brak pliku "+normalized+" w wybranym folderze.");
  return await file.text();
 },"folderu lokalnego");
}
function validateProfile(candidate){
 if(!candidate||!candidate.displayName||!Array.isArray(candidate.programs))throw Error("Nieprawidłowy PROFILE.json: wymagane są displayName i tablica programs.");
 return candidate;
}
async function githubReadFile(repository,path,branch,token){
 const parts=repository.split("/");
 if(parts.length!==2||parts.some(x=>!x))throw Error("Nazwa repozytorium musi mieć format właściciel/repozytorium.");
 const encodedPath=path.split("/").map(encodeURIComponent).join("/");
 const url="https://api.github.com/repos/"+encodeURIComponent(parts[0])+"/"+encodeURIComponent(parts[1])+"/contents/"+encodedPath+"?ref="+encodeURIComponent(branch);
 const headers={Accept:"application/vnd.github.raw+json","X-GitHub-Api-Version":"2022-11-28"};
 if(token)headers.Authorization="Bearer "+token;
 const response=await fetch(url,{headers});
 if(!response.ok){
  if(response.status===404){
   const profileRequest=path==="PROFILE.json";
   throw Error(profileRequest
    ? 'GitHub zwrócił 404 podczas odczytu PROFILE.json. Sprawdź nazwę repozytorium, branch "'+branch+'" oraz czy token ma Contents: Read-only i dostęp do tego prywatnego repozytorium. GitHub celowo zwraca 404 także wtedy, gdy token nie ma dostępu.'
    : 'GitHub zwrócił 404 dla pliku "'+path+'". Sprawdź, czy plik istnieje w repozytorium "'+repository+'" na branchu "'+branch+'". Jeśli repozytorium jest prywatne, sprawdź również dostęp tokena (Contents: Read-only).');
  }
  if(response.status===401||response.status===403)throw Error("GitHub odmówił dostępu podczas odczytu \""+path+"\" ("+response.status+"). Sprawdź, czy token nie wygasł, ma Repository permissions → Contents: Read-only, obejmuje to repozytorium oraz — jeśli organizacja tego wymaga — został zatwierdzony przez organizację.");
  throw Error("GitHub API zwróciło "+response.status+".");
 }
 return await response.text();
}
async function loadFromGitHub(tokenOverride=null){
 const repository=$("githubRepoInput").value.trim()||profile?.dataRepository||profile?.repository|| (profile?.learnerId?("andrzej-org/learning-data-"+profile.learnerId):"");
 if(!repository)throw Error("Podaj nazwę repozytorium ucznia w formacie właściciel/repozytorium.");
 const branch=$("githubBranchInput").value.trim()||profile?.dataBranch||"main";
 const token=tokenOverride||$("githubTokenInput").value.trim();
 $("githubTokenInput").value="";
 try{
  const profileText=await githubReadFile(repository,"PROFILE.json",branch,token);
  profile=validateProfile(JSON.parse(profileText));
  $("githubRepoInput").value=repository;
  clearDashboard();
  await loadProgramCollection(path=>githubReadFile(repository,path,branch,token),"repozytorium "+repository+" ("+branch+")");
 }finally{
  // Token istnieje wyłącznie w pamięci tej operacji; nie jest zapisywany w localStorage ani w plikach.
 }
}
$("programSelector")?.addEventListener("change",ev=>activateProgram(ev.target.value));
$("folderInput")?.addEventListener("change",async ev=>{
 const files=[...(ev.target.files||[])];folderFiles=new Map();
 for(const file of files){
  const relative=file.webkitRelativePath||file.name;
  const path=relative.includes("/")?relative.slice(relative.indexOf("/")+1):relative;
  folderFiles.set(path.replace(/\\/g,"/"),file);
 }
 try{await loadLocalFolder();}catch(err){show(err.message,"error");}
 ev.target.value="";
});
$("chooseFolder")?.addEventListener("click",()=>$("folderInput").click());
$("loadGitHub")?.addEventListener("click",()=>loadFromGitHub(githubToken).catch(err=>show(err.message,"error")));
$("file").addEventListener("change",async ev=>{
 const f=ev.target.files?.[0];if(!f)return;
 try{load(JSON.parse(await f.text()),"STATE");}catch(err){show(err.message,"error");}
 ev.target.value="";
});
$("profileFile").addEventListener("change",async ev=>{
 const f=ev.target.files?.[0];if(!f)return;
 try{
  const candidate=validateProfile(JSON.parse(await f.text()));
  profile=candidate;programStates.clear();state=null;programMarkdown=null;updateProgramSelector();clearDashboard();
  $("githubRepoInput").value=candidate.dataRepository||candidate.repository||("andrzej-org/learning-data-"+candidate.learnerId);
  if(folderFiles.size)await loadLocalFolder();
  else if(githubToken)await loadFromGitHub(githubToken);
  else show("Wczytano profil. Teraz wybierz folder repozytorium ucznia albo pobierz dane z GitHub.","success");
 }catch(err){show(err.message,"error");}
 ev.target.value="";
});
$("demo").addEventListener("click",()=>{
 const demoState={"schemaVersion":2,"programId":"exam-eighth-grade","programVersion":"1.0.0","curriculum":{"repository":"andrzej-org/learning-platform","programId":"exam-eighth-grade","version":"1.0.0","updatePolicy":"notify_and_confirm"},"learnerId":"demo-learner","learnerName":"Uczeń demonstracyjny","subjectId":"english","subjectName":"Język angielski","updatedAt":"2026-12-24T08:00:00+01:00","programStatus":"active","currentPlan":{"nextRecommendedAction":"Utrwalić pytania i przeczenia w Past Simple, a następnie sprawdzić użycie w krótkiej rozmowie.","nextLessonType":"review","currentModuleId":"past-simple","reason":"Uczeń poprawnie rozpoznaje formę czasu przeszłego, ale nadal zdarzają się błędy w pytaniach z did i przeczeniach z didn't.","targetDate":"2026-12-25"},"diagnostic":{"status":"completed","completedAt":"2026-12-20","summary":"Przykładowa diagnoza: podstawowe zdania i słownictwo opanowane częściowo; do utrwalenia czasy przeszłe i samodzielne budowanie pytań."},"competencies":[{"competencyId":"grammar-basics","name":"Podstawy gramatyki","status":"in_progress","confidence":"medium","description":"Budowanie twierdzeń, pytań i przeczeń."},{"competencyId":"speaking","name":"Mówienie","status":"in_progress","confidence":"medium","description":"Krótkie odpowiedzi pełnym zdaniem."},{"competencyId":"vocabulary","name":"Słownictwo","status":"developing","confidence":"medium","description":"Codzienne czynności, szkoła i czas wolny."},{"competencyId":"reading","name":"Czytanie","status":"needs_review","confidence":"low","description":"Wyszukiwanie informacji w krótkim tekście."}],"topics":[{"topicId":"to-be","name":"Czasownik to be","moduleId":"foundations","status":"mastered","confidence":"high"},{"topicId":"present-simple","name":"Present Simple","moduleId":"present-simple","status":"mastered","confidence":"high"},{"topicId":"present-continuous","name":"Present Continuous","moduleId":"present-continuous","status":"in_progress","confidence":"medium"},{"topicId":"past-simple-affirmative","name":"Past Simple — twierdzenia","moduleId":"past-simple","status":"mastered","confidence":"medium"},{"topicId":"past-simple-questions","name":"Past Simple — pytania i przeczenia","moduleId":"past-simple","status":"needs_review","confidence":"medium"},{"topicId":"past-continuous","name":"Past Continuous","moduleId":"past-continuous","status":"not_started","confidence":null},{"topicId":"future-forms","name":"Future forms","moduleId":"future","status":"not_started","confidence":null}],"lessons":[{"lessonId":"demo-001","title":"Powtórka: Present Simple","date":"2026-12-18","type":"practice","mode":"mixed","status":"completed","score":{"percentage":90}},{"lessonId":"demo-002","title":"Past Simple — czasowniki nieregularne","date":"2026-12-20","type":"explanation","mode":"voice","status":"completed","score":{"percentage":80}},{"lessonId":"demo-003","title":"Past Simple — pytania i przeczenia","date":"2026-12-22","type":"practice","mode":"mixed","status":"completed","score":{"percentage":65}},{"lessonId":"demo-004","title":"Krótka rozmowa o minionym weekendzie","date":"2026-12-23","type":"speaking","mode":"voice","status":"completed","score":{"percentage":75}}],"reviews":[{"reviewId":"rev-001","topicId":"past-simple-questions","topicName":"Past Simple — pytania i przeczenia","dueAt":"2026-12-25","priority":"high","status":"planned","lastResult":"partially_correct"},{"reviewId":"rev-002","topicId":"present-continuous","topicName":"Present Continuous","dueAt":"2026-12-27","priority":"medium","status":"planned"},{"reviewId":"rev-003","topicId":"past-simple-affirmative","topicName":"Past Simple — twierdzenia","dueAt":"2026-12-29","priority":"low","status":"planned"}],"errorLog":[{"errorId":"err-001","date":"2026-12-22","topicId":"past-simple-questions","topicName":"Past Simple — pytania","category":"operator","description":"Użycie formy przeszłej czasownika po did.","correction":"Did you go to school?"},{"errorId":"err-002","date":"2026-12-23","topicId":"past-simple-questions","topicName":"Past Simple — przeczenia","category":"verb_form","description":"Użycie went po didn't.","correction":"I didn't go there."}],"assessments":[{"assessmentId":"test-demo-01","title":"Mini-test: czasy teraźniejsze","date":"2026-12-19","type":"module_test","percentage":88,"status":"completed"},{"assessmentId":"test-demo-02","title":"Sprawdzenie Past Simple","date":"2026-12-23","type":"topic_check","percentage":72,"status":"completed"}],"subjectData":{"languageLevelEstimate":"A1+/A2 (orientacyjnie)","exam":{"examYear":null,"examAttempts":[]}}};
 try{load(demoState,"dane DEMO");}
 catch(err){show("Nie udało się wczytać DEMO: "+err.message,"error");}
 $("programSourceStatus").textContent="Dane DEMO · przykładowy program i przykładowe postępy";
});
$("export").addEventListener("click",()=>{
 if(!state)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));
 const a=document.createElement("a");a.href=url;a.download="STATE-"+state.subjectId+"-"+state.programId+".json";a.click();URL.revokeObjectURL(url);
});

document.querySelectorAll("[data-view]").forEach(button=>button.addEventListener("click",()=>{
 const main=document.querySelector("main");
 main?.classList.toggle("content-only",["overview","start"].includes(button.dataset.view));
 const view=button.dataset.view;
 document.querySelectorAll(".nav-link").forEach(x=>x.classList.toggle("active",x===button));
 document.querySelectorAll(".view").forEach(x=>x.classList.toggle("active",x.id==="view-"+view));
 const names={dashboard:"Pulpit",program:"Postępy",overview:"Opis programu",lessons:"Lekcje",reviews:"Powtórki",errors:"Moje błędy",start:"Jak zacząć"};
 $("breadcrumbCurrent").textContent=names[view]||"Pulpit";
}));
document.querySelectorAll("[data-program-tab]").forEach(button=>button.addEventListener("click",()=>renderProgramTab(button.dataset.programTab)));
$("programFile").addEventListener("change",async ev=>{
 const f=ev.target.files?.[0];if(!f)return;
 try{await loadProgramText(await f.text(),f.name);}catch(err){show(err.message,"error");}
 ev.target.value="";
});
document.querySelectorAll("[data-go]").forEach(button=>button.addEventListener("click",()=>{
 const target=document.querySelector('[data-view="'+button.dataset.go+'"]');
 target?.click();
}));



const studentNameInput=$("studentNameInput");
const studentRepoPreview=$("studentRepoPreview");
const startPrompt=$("startPromptText");
const continuePrompt=$("continuePromptText");
const fromZeroPrompt=$("fromZeroPromptText");
const updateStudentPrompt=()=>{
 if(!studentNameInput)return;
 const slug=studentNameInput.value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
 const studentRepository="andrzej-org/"+(slug?"learning-data-"+slug:"learning-data-NAZWA");
 [startPrompt,continuePrompt,fromZeroPrompt].filter(Boolean).forEach(prompt=>{
  prompt.textContent=prompt.textContent.replace(/andrzej-org\/learning-data-[^\s`]+/g,studentRepository);
 });
 if(studentRepoPreview)studentRepoPreview.textContent="Repozytorium ucznia: "+studentRepository;
};
studentNameInput?.addEventListener("input",updateStudentPrompt);

document.querySelectorAll("[data-copy-target]").forEach(button=>{
 button.addEventListener("click",async()=>{
  const source=$(button.dataset.copyTarget);
  const status=button.closest(".start-step-content, .start-final")?.querySelector(".copy-status");
  const value=source?.textContent||"";
  if(!value.trim()){if(status)status.textContent="Nie udało się odczytać promptu.";return;}
  try{
   if(navigator.clipboard?.writeText){
    await navigator.clipboard.writeText(value);
   }else{
    const temp=document.createElement("textarea");
    temp.value=value;temp.style.position="fixed";temp.style.opacity="0";
    document.body.appendChild(temp);temp.select();
    const copied=document.execCommand("copy");temp.remove();
    if(!copied)throw Error("copy failed");
   }
   if(status)status.textContent="Prompt skopiowany. Możesz wkleić go do nowej rozmowy ChatGPT.";
   button.classList.add("copied");
   const original=button.dataset.originalLabel||(button.dataset.originalLabel=button.textContent.trim());
   button.innerHTML='<span aria-hidden="true">✓</span> Skopiowano';
   window.setTimeout(()=>{button.classList.remove("copied");button.innerHTML='<span aria-hidden="true">⧉</span> '+original;},2200);
  }catch(error){
   if(status)status.textContent="Kopiowanie zostało zablokowane przez przeglądarkę. Spróbuj ponownie.";
  }
 });
});

})();
/* Rozmiar głównej treści: kontrolki pozostają poza skalowanym obszarem. */
(()=>{
 const root=document.documentElement,key="learning-content-scale";
 let scale=1;
 try{const saved=Number(localStorage.getItem(key));if(saved>=0.9&&saved<=1.3)scale=saved;}catch(_){}
 const apply=()=>{root.style.setProperty("--content-scale",String(scale));try{localStorage.setItem(key,String(scale));}catch(_){}};
 document.getElementById("fontDown")?.addEventListener("click",()=>{scale=Math.max(.9,Math.round((scale-.1)*10)/10);apply();});
 document.getElementById("fontUp")?.addEventListener("click",()=>{scale=Math.min(1.3,Math.round((scale+.1)*10)/10);apply();});
 document.getElementById("fontReset")?.addEventListener("click",()=>{scale=1;apply();});
 apply();
})();

/* Zamykanie menu Pliki i Preferencje po kliknięciu poza ich obszarem. */
(()=>{
 const menus=[...document.querySelectorAll(".toolbar-menu")];
 document.addEventListener("pointerdown",event=>{
  for(const menu of menus){
   if(!menu.contains(event.target))menu.open=false;
  }
 });
 document.addEventListener("keydown",event=>{
  if(event.key==="Escape")menus.forEach(menu=>menu.open=false);
 });
})();

/* Preferencje palety kolorystycznej. */
(()=>{
 const root=document.documentElement,key="learning-color-palette";
 const allowed=["violet","blue","teal","rose"];
 let current="violet";
 try{const saved=localStorage.getItem(key);if(allowed.includes(saved))current=saved;}catch(_){}
 const apply=()=>{
  root.dataset.palette=current;
  document.querySelectorAll("[data-palette]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.palette===current)));
  try{localStorage.setItem(key,current);}catch(_){}
 };
 document.querySelectorAll(".palette-choice").forEach(button=>button.addEventListener("click",()=>{
  if(allowed.includes(button.dataset.palette)){current=button.dataset.palette;apply();}
 }));
 apply();
})();
