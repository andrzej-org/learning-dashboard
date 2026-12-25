(function(root){
"use strict";
const list=value=>Array.isArray(value)?value:[];
const clamp=value=>Math.max(0,Math.min(100,Math.round(Number(value)||0)));
function topicProgress(topic){
 const raw=topic?.progressPercentage??topic?.progress;
 if(raw!==undefined&&raw!==null&&raw!=="")return clamp(raw);
 return ({mastered:100,in_progress:55,developing:35,needs_review:45,recheck:35,not_started:0})[topic?.status]??0;
}
function programProgress(state){
 const topics=list(state?.topics),completed=topics.filter(t=>t?.status==="mastered").length;
 const percent=topics.length?clamp(completed/topics.length*100):0;
 return {percent,remaining:100-percent,completed,total:topics.length};
}
function completedLessons(state){return list(state?.lessons).filter(x=>x?.status==="completed");}
function pendingReviews(state){return list(state?.reviews).filter(x=>!["completed","cancelled"].includes(x?.status));}
function latestLesson(state){
 return completedLessons(state).slice().sort((a,b)=>String(b?.date||"").localeCompare(String(a?.date||"")))[0]||null;
}
function buildModel(profile,state,program){
 const p=programProgress(state),lessons=completedLessons(state),reviews=pendingReviews(state);
 const match=!profile?.learnerId||profile.learnerId===state?.learnerId,last=latestLesson(state);
 return {
  student:{name:match?(profile?.displayName||state?.learnerName||state?.learnerId||"Nieznany uczeń"):(state?.learnerName||state?.learnerId||"Nieznany uczeń"),id:state?.learnerId||null},
  program:{name:program?.displayName||program?.name||state?.programName||state?.programId||"—",id:state?.programId||null,version:state?.programVersion||null,progress:p.percent,remaining:p.remaining,masteredTopics:p.completed,totalTopics:p.total},
  lessons:{completed:lessons.length,last:last?{title:last.title||last.lessonId||"Lekcja",date:last.date||null,score:last.score?.percentage??null}:null},
  reviews:{pending:reviews.length,items:reviews.map(r=>({name:r?.topicName||r?.title||r?.topicId||"Powtórka",dueAt:r?.dueAt||null,priority:r?.priority||"normal",status:r?.status||"planned"}))},
  topics:list(state?.topics).map(t=>({id:t?.topicId||null,name:t?.name||t?.title||t?.topicId||"Temat",progress:topicProgress(t),status:t?.status||"unknown"})),
  diagnostic:{status:state?.diagnostic?.status||"not_started",completedAt:state?.diagnostic?.completedAt||null},
  nextStep:state?.currentPlan?.nextRecommendedAction||state?.currentPlan?.reason||"Brak zapisanej rekomendacji.",
  nextStepReason:state?.currentPlan?.reason||null,updatedAt:state?.updatedAt||null
 };
}
root.DashboardCore=Object.freeze({clamp,topicProgress,programProgress,completedLessons,pendingReviews,latestLesson,buildModel});
})(typeof window!=="undefined"?window:globalThis);
