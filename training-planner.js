(()=>{'use strict';
const KEY='onTrainingPrograms_v1';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||'null');return x&&Array.isArray(x.programs)?{...x,events:Array.isArray(x.events)?x.events:[]}:{programs:[],events:[],activeId:null}}catch{return{programs:[],events:[],activeId:null}}};
const pad=n=>String(n).padStart(2,'0');
let db=read(),view='month',cursor=new Date(),selectedDate=key(new Date()),selectedWorkoutId=null;
const save=()=>localStorage.setItem(KEY,JSON.stringify(db));
function key(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
const parseDate=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d,12)};
const shift=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const fmtDate=d=>d.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
const active=()=>db.programs.find(p=>p&&p.id===db.activeId&&p.program&&Array.isArray(p.program.workouts))||null;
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
function workoutsOn(date){
 const out=[];
 db.programs.forEach(p=>{if(!p||!p.program||!Array.isArray(p.program.workouts)||!p.startDate)return;p.program.workouts.forEach(w=>{
  if(!w||!Number.isInteger(w.week)||!Number.isInteger(w.dayOffset))return;
  const d=shift(parseDate(p.startDate),(w.week-1)*7+w.dayOffset);
  if(key(d)===date)out.push({kind:'workout',workout:w,program:p,done:!!p.completed?.[w.id]});
 });});
 return out;
}
function eventsOn(date){return db.events.filter(e=>e.date===date).map(event=>({kind:'event',event}))}
function entriesOn(date){return [...workoutsOn(date),...eventsOn(date)]}
function renderPrograms(){
 const sel=$('tpProgramSelect'),list=$('tpProgramSummary');
 if(!sel||!list)return;
 sel.innerHTML=db.programs.filter(p=>p&&p.program&&Array.isArray(p.program.workouts)).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.program.name||'Untitled program')+' · '+esc(p.startDate||'No start date')+'</option>').join('');
 if(db.activeId&&db.programs.some(p=>p.id===db.activeId))sel.value=db.activeId;
 else if(db.programs.some(p=>p&&p.program&&Array.isArray(p.program.workouts))){db.activeId=db.programs.find(p=>p&&p.program&&Array.isArray(p.program.workouts)).id;sel.value=db.activeId;save()}
 const p=active();
 if(!p){list.innerHTML='<p class="hint">No program imported. Your calendar can still contain standalone events.</p>';$('tpStartDate').value='';$('tpRemoveProgram').disabled=true}
 else{
  $('tpRemoveProgram').disabled=false;
  const workouts=p.program.workouts,done=Object.keys(p.completed||{}).filter(id=>p.completed[id]).length;
  list.innerHTML='<div class="stats"><div><b>'+workouts.length+'</b><small>PLANNED SESSIONS</small></div><div><b>'+done+'</b><small>COMPLETED</small></div><div><b>'+p.program.durationWeeks+'</b><small>WEEKS</small></div></div><p class="hint">'+esc(p.program.description||'')+'</p><p class="hint"><b>Methodology:</b> '+esc(p.program.methodology?.name||'Not specified')+'</p>'+(p.program.programType==='TEST_ONLY'?'<p class="hint" style="color:#ff9a55"><b>TEST PROGRAM — NOT A TRAINING PRESCRIPTION.</b></p>':'');
  $('tpStartDate').value=p.startDate;
 }
 renderCalendar();
}
function monthTitle(d){return d.toLocaleDateString(undefined,{month:'long',year:'numeric'})}
function renderCalendar(){
 const grid=$('tpCalendar'),label=$('tpCalendarLabel'),dayPanel=$('tpSelectedDay');
 if(!grid||!label||!dayPanel)return;
 $('tpMonthView').classList.toggle('active',view==='month');$('tpWeekView').classList.toggle('active',view==='week');
 $('tpPrevPeriod').disabled=false;$('tpNextPeriod').disabled=false;
 label.textContent=view==='month'?monthTitle(cursor):'WEEK OF '+parseDate(selectedDate).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
 if(view==='month'){
  const first=new Date(cursor.getFullYear(),cursor.getMonth(),1,12),start=shift(first,-first.getDay());
  const count=Math.ceil((first.getDay()+new Date(cursor.getFullYear(),cursor.getMonth()+1,0).getDate())/7)*7;
  grid.className='tc-grid tc-month';
  grid.innerHTML=['S','M','T','W','T','F','S'].map(d=>'<div class="tc-weekday">'+d+'</div>').join('')+Array.from({length:count},(_,i)=>{
   const d=shift(start,i),date=key(d),items=entriesOn(date),outside=d.getMonth()!==cursor.getMonth();
   return '<button class="tc-cell '+(outside?'tc-outside ':'')+(date===selectedDate?'tc-selected ':'')+(date===key(new Date())?'tc-today':'')+'" data-tc-date="'+date+'"><b>'+d.getDate()+'</b><span class="tc-dots">'+items.slice(0,4).map(x=>'<i class="'+(x.kind==='workout'?'tc-dot-workout':'tc-dot-event')+'"></i>').join('')+'</span><small>'+items.length+(items.length?' item'+(items.length===1?'':'s'):'')+'</small></button>';
  }).join('');
 }else{
  const start=shift(parseDate(selectedDate),-parseDate(selectedDate).getDay());
  grid.className='tc-grid tc-week';
  grid.innerHTML=Array.from({length:7},(_,i)=>{
   const d=shift(start,i),date=key(d),items=entriesOn(date);
   return '<button class="tc-weekday-card '+(date===selectedDate?'tc-selected':'')+'" data-tc-date="'+date+'"><small>'+d.toLocaleDateString(undefined,{weekday:'short'}).toUpperCase()+'</small><b>'+d.getDate()+'</b><span>'+items.length+' item'+(items.length===1?'':'s')+'</span></button>';
  }).join('');
 }
 renderSelectedDay();
}
function renderSelectedDay(){
 const panel=$('tpSelectedDay'),date=selectedDate,items=entriesOn(date);
 $('tpSelectedDate').textContent=fmtDate(parseDate(date));
 if(!items.length){panel.innerHTML='<p class="hint">Nothing scheduled. Add an event or import a training program.</p>';return}
 panel.innerHTML=items.map(item=>{
  if(item.kind==='workout'){
   const w=item.workout;
   return '<button class="tc-entry tc-workout" data-tp-workout="'+esc(w.id)+'" data-tp-program="'+esc(item.program.id)+'"><span><b>'+esc(w.title)+'</b><small>PROGRAM · '+esc(item.program.program.name)+' · '+esc(w.discipline)+(w.durationMinutes?' · '+w.durationMinutes+' min':'')+'</small></span><strong>'+(item.done?'✓':'›')+'</strong></button>';
  }
  const e=item.event;
  return '<button type="button" class="tc-entry tc-personal" data-open-event="'+esc(e.id)+'"><span><b>'+esc(e.title)+'</b><small>'+esc(e.type)+'</small></span><strong>›</strong></button>';
 }).join('');
}
function openDetail(id,programId){
 const p=db.programs.find(x=>x.id===programId)||active(),w=p&&p.program.workouts.find(x=>x.id===id),modal=$('tpWorkoutModal');
 if(!p||!w||!modal)return;
 selectedWorkoutId=id;renderDetail(id,p);
 modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';$('tpWorkoutClose').focus();
}
function closeDetail(){const modal=$('tpWorkoutModal');if(!modal)return;modal.classList.remove('open');modal.setAttribute('aria-hidden','true');document.body.style.overflow=''}
function renderDetail(id,p=active()){
 const w=p&&p.program.workouts.find(x=>x.id===id),el=$('tpWorkoutModalContent');if(!p||!w||!el)return;
 const done=!!(p.completed&&p.completed[id]);
 $('tpWorkoutModalTitle').textContent=w.title;
 $('tpWorkoutModalMeta').textContent=fmtDate(shift(parseDate(p.startDate),(w.week-1)*7+w.dayOffset))+' · WEEK '+w.week+' · '+w.discipline;
 el.innerHTML='<article class="card"><div class="heading" style="margin-top:0"><div><small>'+esc(w.discipline)+' · '+esc(w.sessionType||'SESSION')+'</small><h2>'+esc(w.title)+'</h2></div><span class="str-chip">'+(done?'COMPLETED':'PLANNED')+'</span></div><p>'+esc(w.objective)+'</p>'+(w.description?'<p class="hint">'+esc(w.description)+'</p>':'')+'<div class="stats"><div><b>'+(w.durationMinutes??'—')+'</b><small>MINUTES</small></div><div><b>'+esc(w.distance||'—')+'</b><small>DISTANCE</small></div><div><b>'+esc(w.load||'—')+'</b><small>LOAD</small></div></div>'+(w.targetIntensity?'<p><b>Target intensity:</b> '+esc(w.targetIntensity)+'</p>':'')+(w.steps?.length?'<div class="heading"><h3>SESSION INSTRUCTIONS</h3></div>'+w.steps.map((s,i)=>'<div class="result"><span><b>'+esc(s.label||('Step '+(i+1)))+'</b><small>'+esc(s.details||'')+'</small></span></div>').join(''):'')+(w.rationale?'<div class="heading"><h3>WHY THIS SESSION?</h3></div><p class="hint">'+esc(w.rationale)+'</p>':'')+(w.progression?'<p class="hint"><b>Progression:</b> '+esc(w.progression)+'</p>':'')+(w.recoveryNotes?'<p class="hint"><b>Recovery:</b> '+esc(w.recoveryNotes)+'</p>':'')+'<button class="primary wide" id="tpToggleComplete" data-id="'+esc(w.id)+'" data-program="'+esc(p.id)+'">'+(done?'Undo completion':'Mark complete')+'</button></article>';
}
function importFile(file){
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const program=validate(JSON.parse(String(reader.result||''))),start=$('tpImportStart').value||key(new Date());
   if(db.programs.some(x=>x.program.programId===program.programId&&x.startDate===start))throw Error('This program is already imported with that start date.');
   const record={id:'tp-'+Date.now(),startDate:start,importedAt:new Date().toISOString(),program,completed:{}};
   db.programs.unshift(record);db.activeId=record.id;selectedDate=start;cursor=parseDate(start);save();renderPrograms();toast('Program imported — calendar populated');
  }catch(e){$('tpImportStatus').textContent='Import failed: '+e.message;toast('Program import failed')}
 };
 reader.onerror=()=>{$('tpImportStatus').textContent='Could not read that file.'};reader.readAsText(file);
}
function openEventForm(){
 $('tcEventForm').reset();$('tcEventDate').value=selectedDate;$('tcEventModal').classList.add('open');$('tcEventModal').setAttribute('aria-hidden','false');document.body.style.overflow='hidden';$('tcEventTitle').focus();
}
function closeEventForm(){const m=$('tcEventModal');m.classList.remove('open');m.setAttribute('aria-hidden','true');document.body.style.overflow=''}
function openEventDetail(id){
 const event=db.events.find(x=>x.id===id),modal=$('tcEventDetailModal');if(!event||!modal)return;
 $('tcEventDetailTitle').textContent=event.title||'Personal event';
 $('tcEventDetailMeta').textContent=fmtDate(parseDate(event.date))+' · '+(event.type||'Personal');
 $('tcEventDetailContent').innerHTML='<article class="card"><div class="heading" style="margin-top:0"><div><small>PERSONAL CALENDAR EVENT</small><h2>'+esc(event.title||'Untitled event')+'</h2></div><span class="str-chip">'+esc(event.type||'Personal')+'</span></div><p><b>Date:</b> '+esc(fmtDate(parseDate(event.date)))+'</p><div class="heading"><h3>NOTES</h3></div><p class="hint" style="white-space:pre-wrap">'+(event.notes?esc(event.notes):'No notes added for this event.')+'</p><button type="button" class="tc-delete wide" id="tcDeleteEventDetail" data-event-id="'+esc(event.id)+'">Delete event</button></article>';
 modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';$('tcEventDetailClose').focus();
}
function closeEventDetail(){const modal=$('tcEventDetailModal');if(!modal)return;modal.classList.remove('open');modal.setAttribute('aria-hidden','true');document.body.style.overflow=''}
function init(){
 if(!$('tpImportButton'))return;
 $('tpImportStart').value=key(new Date());$('tpImportButton').onclick=()=>$('tpProgramFile').click();
 $('tpProgramFile').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0];if(f){$('tpImportStatus').textContent='Validating program…';importFile(f)}e.target.value=''});
 $('tpProgramSelect').addEventListener('change',e=>{db.activeId=e.target.value;closeDetail();save();renderPrograms()});
 $('tpStartDate').addEventListener('change',e=>{const p=active();if(!p||!e.target.value)return;p.startDate=e.target.value;selectedDate=e.target.value;cursor=parseDate(e.target.value);save();renderPrograms();toast('Program start date updated')});
 $('tpPrevPeriod').onclick=()=>{if(view==='month')cursor=new Date(cursor.getFullYear(),cursor.getMonth()-1,1,12);else selectedDate=key(shift(parseDate(selectedDate),-7));renderCalendar()};
 $('tpNextPeriod').onclick=()=>{if(view==='month')cursor=new Date(cursor.getFullYear(),cursor.getMonth()+1,1,12);else selectedDate=key(shift(parseDate(selectedDate),7));renderCalendar()};
 $('tpToday').onclick=()=>{const d=new Date();selectedDate=key(d);cursor=d;renderCalendar()};
 $('tpMonthView').onclick=()=>{view='month';cursor=parseDate(selectedDate);renderCalendar()};
 $('tpWeekView').onclick=()=>{view='week';renderCalendar()};
 $('tpCalendar').addEventListener('click',e=>{const b=e.target.closest('[data-tc-date]');if(b){selectedDate=b.dataset.tcDate;renderCalendar()}});
 $('tpSelectedDay').addEventListener('click',e=>{
  const w=e.target.closest('[data-tp-workout]');if(w){openDetail(w.dataset.tpWorkout,w.dataset.tpProgram);return}
  const event=e.target.closest('[data-open-event]');if(event){openEventDetail(event.dataset.openEvent)}
 });
 $('tcEventDetailContent').addEventListener('click',e=>{
  const del=e.target.closest('#tcDeleteEventDetail');if(!del)return;
  if(!confirm('Delete this personal calendar event?'))return;
  db.events=db.events.filter(x=>x.id!==del.dataset.eventId);save();closeEventDetail();renderCalendar();toast('Calendar event removed');
 });
 $('tcAddEvent').onclick=openEventForm;$('tcEventClose').onclick=closeEventForm;
 $('tcEventModal').addEventListener('click',e=>{if(e.target===$('tcEventModal'))closeEventForm()});
 $('tcEventDetailClose').onclick=closeEventDetail;$('tcEventDetailModal').addEventListener('click',e=>{if(e.target===$('tcEventDetailModal'))closeEventDetail()});
 $('tcEventCancel').onclick=closeEventForm;
 $('tcEventForm').onsubmit=e=>{
  e.preventDefault();const title=$('tcEventTitle').value.trim(),date=$('tcEventDate').value;
  if(!title||!date)return;
  db.events.push({id:'evt-'+Date.now(),title,date,type:$('tcEventType').value,notes:$('tcEventNotes').value.trim(),createdAt:new Date().toISOString()});
  selectedDate=date;cursor=parseDate(date);save();closeEventForm();renderCalendar();toast('Event added to calendar');
 };
 $('tpWorkoutModalContent').addEventListener('click',e=>{
  const b=e.target.closest('#tpToggleComplete');if(!b)return;
  const p=db.programs.find(x=>x.id===b.dataset.program);if(!p)return;
  const id=b.dataset.id;p.completed=p.completed||{};
  if(p.completed[id])delete p.completed[id];else p.completed[id]=new Date().toISOString();
  save();renderCalendar();renderDetail(id,p);toast(p.completed[id]?'Session marked complete':'Completion undone');
 });
 $('tpWorkoutClose').onclick=closeDetail;$('tpWorkoutModal').addEventListener('click',e=>{if(e.target===$('tpWorkoutModal'))closeDetail()});
 $('tcEventModal').addEventListener('keydown',e=>{if(e.key==='Escape')closeEventForm()});
 $('tcEventDetailModal').addEventListener('keydown',e=>{if(e.key==='Escape')closeEventDetail()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeDetail();closeEventForm();closeEventDetail()}});
 $('tpRemoveProgram').onclick=()=>{const p=active();if(!p)return;if(!confirm('Remove this imported program and its completion marks? Standalone calendar events and all other ON data will remain.'))return;db.programs=db.programs.filter(x=>x.id!==p.id);db.activeId=db.programs[0]?.id||null;closeDetail();save();renderPrograms();toast('Program removed; personal events kept')};
 try{renderPrograms();renderCalendar()}catch(error){console.error('ON calendar render failed:',error);const grid=$('tpCalendar');if(grid)grid.innerHTML='<p class="hint">The calendar hit a data issue while loading. Your saved data has not been changed. Refresh ON and try again.</p>';const status=$('tpImportStatus');if(status)status.textContent='Calendar loading error: '+(error&&error.message?error.message:'Unknown error')}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();