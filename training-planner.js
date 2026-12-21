(()=>{'use strict';
const KEY='onTrainingPrograms_v1';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||'null');return x&&Array.isArray(x.programs)?x:{programs:[],activeId:null}}catch{return{programs:[],activeId:null}}};
let db=read(),week=1,selectedWorkoutId=null;
const save=()=>localStorage.setItem(KEY,JSON.stringify(db));
const pad=n=>String(n).padStart(2,'0');
const key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parseDate=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d,12)};
const shift=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const fmtDate=d=>d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
const active=()=>db.programs.find(p=>p.id===db.activeId)||null;
const toast=m=>{const t=$('toast');if(t){t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2200)}};
function validate(p){
 if(!p||p.format!=='on-training-program')throw Error('This is not an ON training program file.');
 if(p.formatVersion!==1)throw Error('Unsupported program format version. Expected version 1.');
 if(typeof p.programId!=='string'||!p.programId.trim())throw Error('Program is missing programId.');
 if(typeof p.name!=='string'||!p.name.trim())throw Error('Program is missing its name.');
 if(!Number.isInteger(p.durationWeeks)||p.durationWeeks<1||p.durationWeeks>52)throw Error('Program duration must be 1–52 whole weeks.');
 if(!Array.isArray(p.workouts)||!p.workouts.length||p.workouts.length>500)throw Error('Program must contain 1–500 scheduled workouts.');
 const ids=new Set();
 p.workouts.forEach((w,i)=>{
  if(!w||typeof w!=='object')throw Error('Workout '+(i+1)+' is invalid.');
  if(typeof w.id!=='string'||!w.id.trim()||ids.has(w.id))throw Error('Workout '+(i+1)+' needs a unique ID.');
  ids.add(w.id);
  if(!Number.isInteger(w.week)||w.week<1||w.week>p.durationWeeks)throw Error('Workout '+w.id+' has a week outside the program duration.');
  if(!Number.isInteger(w.dayOffset)||w.dayOffset<0||w.dayOffset>6)throw Error('Workout '+w.id+' needs dayOffset from 0 to 6.');
  if(typeof w.title!=='string'||!w.title.trim()||typeof w.discipline!=='string'||typeof w.objective!=='string')throw Error('Workout '+w.id+' is missing its title, discipline, or objective.');
  if(w.durationMinutes!=null&&(!Number.isFinite(Number(w.durationMinutes))||Number(w.durationMinutes)<0))throw Error('Workout '+w.id+' has an invalid duration.');
  if(w.steps!=null&&!Array.isArray(w.steps))throw Error('Workout '+w.id+' steps must be an array.');
 });
 return p;
}
function renderPrograms(){
 const sel=$('tpProgramSelect'),list=$('tpProgramSummary');
 if(!sel||!list)return;
 sel.innerHTML=db.programs.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.program.name)+' · '+esc(p.startDate)+'</option>').join('');
 if(db.activeId&&db.programs.some(p=>p.id===db.activeId))sel.value=db.activeId;
 else if(db.programs.length){db.activeId=db.programs[0].id;sel.value=db.activeId;save()}
 const p=active();
 if(!p){list.innerHTML='<p class="hint">No program imported yet. Import a JSON program or download the test program below.</p>';renderCalendar();return}
 const workouts=p.program.workouts,done=Object.keys(p.completed||{}).filter(id=>p.completed[id]).length;
 list.innerHTML='<div class="stats"><div><b>'+workouts.length+'</b><small>PLANNED SESSIONS</small></div><div><b>'+done+'</b><small>COMPLETED</small></div><div><b>'+p.program.durationWeeks+'</b><small>WEEKS</small></div></div><p class="hint">'+esc(p.program.description||'')+'</p><p class="hint"><b>Methodology:</b> '+esc(p.program.methodology?.name||'Not specified')+'</p>'+(p.program.programType==='TEST_ONLY'?'<p class="hint" style="color:#ff9a55"><b>TEST PROGRAM — NOT A TRAINING PRESCRIPTION.</b></p>':'');
 $('tpStartDate').value=p.startDate;
 week=Math.min(Math.max(1,week),p.program.durationWeeks);
 renderCalendar();
}
function renderCalendar(){
 const p=active(),cal=$('tpCalendar'),label=$('tpWeekLabel'),detail=$('tpWorkoutDetail');
 if(!cal||!label||!detail)return;
 if(!p){label.textContent='No active program';cal.innerHTML='<p class="hint">Import a program to populate your calendar.</p>';detail.innerHTML='';return}
 const start=parseDate(p.startDate),weekStart=shift(start,(week-1)*7),weekEnd=shift(weekStart,6);
 label.textContent='WEEK '+week+' OF '+p.program.durationWeeks+' · '+fmtDate(weekStart)+' – '+fmtDate(weekEnd);
 const done=p.completed||{};
 cal.innerHTML=Array.from({length:7},(_,i)=>{
  const date=shift(weekStart,i),offset=(week-1)*7+i;
  const items=p.program.workouts.filter(w=>w.week===week&&w.dayOffset===i);
  return '<article class="card tp-day"><div class="heading" style="margin-top:0"><div><small>'+esc(date.toLocaleDateString(undefined,{weekday:'long'}).toUpperCase())+'</small><h3>'+date.getDate()+' '+esc(date.toLocaleDateString(undefined,{month:'short'}))+'</h3></div><small>'+items.length+' SESSION'+(items.length===1?'':'S')+'</small></div>'+(items.length?items.map(w=>'<button class="tp-workout '+(done[w.id]?'tp-done':'')+'" data-tp-workout="'+esc(w.id)+'"><span><b>'+esc(w.title)+'</b><small>'+esc(w.discipline)+' · '+esc(w.sessionType||'Session')+(w.durationMinutes?' · '+w.durationMinutes+' min':'')+'</small></span><span>'+(done[w.id]?'✓':'›')+'</span></button>').join(''):'<p class="hint">No scheduled session</p>')+'</article>';
 }).join('');
 if(selectedWorkoutId&&!p.program.workouts.some(w=>w.id===selectedWorkoutId))selectedWorkoutId=null;
 detail.innerHTML='';
 $('tpPrevWeek').disabled=week<=1;$('tpNextWeek').disabled=week>=p.program.durationWeeks;
}
function openDetail(id){
 const p=active(),w=p&&p.program.workouts.find(x=>x.id===id),modal=$('tpWorkoutModal');
 if(!p||!w||!modal)return;
 selectedWorkoutId=id;renderDetail(id);
 modal.classList.add('open');modal.setAttribute('aria-hidden','false');
 document.body.style.overflow='hidden';
 $('tpWorkoutClose').focus();
}
function closeDetail(){
 const modal=$('tpWorkoutModal');if(!modal)return;
 modal.classList.remove('open');modal.setAttribute('aria-hidden','true');
 document.body.style.overflow='';
}
function renderDetail(id){
 const p=active(),w=p&&p.program.workouts.find(x=>x.id===id),el=$('tpWorkoutModalContent');if(!p||!w||!el)return;
 const done=!!(p.completed&&p.completed[id]);
 $('tpWorkoutModalTitle').textContent=w.title;
 $('tpWorkoutModalMeta').textContent=fmtDate(shift(parseDate(p.startDate),(w.week-1)*7+w.dayOffset))+' · WEEK '+w.week+' · '+w.discipline;
 el.innerHTML='<article class="card"><div class="heading" style="margin-top:0"><div><small>'+esc(w.discipline)+' · '+esc(w.sessionType||'SESSION')+'</small><h2>'+esc(w.title)+'</h2></div><span class="str-chip">'+(done?'COMPLETED':'PLANNED')+'</span></div><p>'+esc(w.objective)+'</p>'+(w.description?'<p class="hint">'+esc(w.description)+'</p>':'')+'<div class="stats"><div><b>'+(w.durationMinutes??'—')+'</b><small>MINUTES</small></div><div><b>'+esc(w.distance||'—')+'</b><small>DISTANCE</small></div><div><b>'+esc(w.load||'—')+'</b><small>LOAD</small></div></div>'+(w.targetIntensity?'<p><b>Target intensity:</b> '+esc(w.targetIntensity)+'</p>':'')+(w.steps?.length?'<div class="heading"><h3>SESSION INSTRUCTIONS</h3></div>'+w.steps.map((s,i)=>'<div class="result"><span><b>'+esc(s.label||('Step '+(i+1)))+'</b><small>'+esc(s.details||'')+'</small></span></div>').join(''):'')+(w.rationale?'<div class="heading"><h3>WHY THIS SESSION?</h3></div><p class="hint">'+esc(w.rationale)+'</p>':'')+(w.progression?'<p class="hint"><b>Progression:</b> '+esc(w.progression)+'</p>':'')+(w.recoveryNotes?'<p class="hint"><b>Recovery:</b> '+esc(w.recoveryNotes)+'</p>':'')+'<button class="primary wide" id="tpToggleComplete" data-id="'+esc(w.id)+'">'+(done?'Undo completion':'Mark complete')+'</button></article>';
}
function importFile(file){
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const program=validate(JSON.parse(String(reader.result||'')));
   const start=$('tpImportStart').value||key(new Date());
   const duplicate=db.programs.find(x=>x.program.programId===program.programId&&x.startDate===start);
   if(duplicate)throw Error('This program is already imported with that start date.');
   const record={id:'tp-'+Date.now(),startDate:start,importedAt:new Date().toISOString(),program,completed:{}};
   db.programs.unshift(record);db.activeId=record.id;week=1;selectedWorkoutId=null;save();renderPrograms();toast('Program imported — calendar populated');
  }catch(e){$('tpImportStatus').textContent='Import failed: '+e.message;toast('Program import failed')}
 };
 reader.onerror=()=>{$('tpImportStatus').textContent='Could not read that file.'};
 reader.readAsText(file);
}
function init(){
 if(!$('tpImportButton'))return;
 $('tpImportStart').value=key(new Date());
 $('tpImportButton').onclick=()=>$('tpProgramFile').click();
 $('tpProgramFile').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0];if(f){$('tpImportStatus').textContent='Validating program…';importFile(f)}e.target.value=''});
 $('tpProgramSelect').addEventListener('change',e=>{db.activeId=e.target.value;week=1;selectedWorkoutId=null;closeDetail();save();renderPrograms()});
 $('tpStartDate').addEventListener('change',e=>{const p=active();if(!p||!e.target.value)return;p.startDate=e.target.value;week=1;selectedWorkoutId=null;save();renderPrograms();toast('Program start date updated')});
 $('tpPrevWeek').onclick=()=>{week=Math.max(1,week-1);selectedWorkoutId=null;renderCalendar()};
 $('tpNextWeek').onclick=()=>{const p=active();week=Math.min(p?p.program.durationWeeks:1,week+1);selectedWorkoutId=null;renderCalendar()};
 $('tpCalendar').addEventListener('click',e=>{const b=e.target.closest('[data-tp-workout]');if(b){openDetail(b.dataset.tpWorkout)}});
 $('tpWorkoutModalContent').addEventListener('click',e=>{const b=e.target.closest('#tpToggleComplete');if(!b)return;const p=active(),id=b.dataset.id;if(!p)return;p.completed=p.completed||{};if(p.completed[id])delete p.completed[id];else p.completed[id]=new Date().toISOString();save();renderPrograms();selectedWorkoutId=id;renderDetail(id);toast(p.completed[id]?'Session marked complete':'Completion undone')});
 $('tpWorkoutClose').onclick=closeDetail;
 $('tpWorkoutModal').addEventListener('click',e=>{if(e.target===$('tpWorkoutModal'))closeDetail()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('tpWorkoutModal').classList.contains('open'))closeDetail()});
 $('tpRemoveProgram').onclick=()=>{const p=active();if(!p)return;if(!confirm('Remove this imported program and its completion marks? Your existing workouts and other ON data will not be affected.'))return;db.programs=db.programs.filter(x=>x.id!==p.id);db.activeId=db.programs[0]?.id||null;week=1;selectedWorkoutId=null;closeDetail();save();renderPrograms();toast('Imported program removed')};
 renderPrograms();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();