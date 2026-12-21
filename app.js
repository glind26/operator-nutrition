const K='operatorNutrition_v1',base={profile:{feet:6,inches:3,age:20,sex:'male',weight:232,goal:210,activity:1.55,pace:400,protein:180,carbs:250,fat:75},days:{},weights:[],favorites:[]};let s;try{s={...structuredClone(base),...JSON.parse(localStorage.getItem(K)||'{}')}}catch{s=structuredClone(base)}const $=id=>document.getElementById(id),day=()=>new Date().toISOString().slice(0,10),today=()=>s.days[day()]??(s.days[day()]={foods:[],activities:[],water:0}),save=()=>localStorage.setItem(K,JSON.stringify(s)),n=x=>Number(x)||0,fmt=x=>Math.round(x).toLocaleString(),esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),toast=x=>{$('toast').textContent=x;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2100)},p=()=>s.profile;
function targets(){let kg=p().weight*.453592,cm=(p().feet*12+p().inches)*2.54,bmr=10*kg+6.25*cm-5*p().age+(p().sex==='male'?5:-161),tdee=bmr*p().activity;return{bmr:Math.round(bmr),tdee:Math.round(tdee),cal:Math.max(1500,Math.round(tdee-p().pace))}}
function totals(){let f=today().foods;return{cal:f.reduce((a,x)=>a+n(x.cal),0),pro:f.reduce((a,x)=>a+n(x.pro),0),carb:f.reduce((a,x)=>a+n(x.carb),0),fat:f.reduce((a,x)=>a+n(x.fat),0)}}
function render(){let t=targets(),m=totals(),d=today(),burn=d.activities.reduce((a,x)=>a+n(x.burn),0);$('date').textContent=new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'});$('target').textContent=fmt(t.cal);$('eaten').textContent=fmt(m.cal);$('burned').textContent=fmt(burn);$('remaining').textContent=fmt(t.cal-m.cal);$('calBar').style.width=Math.min(100,m.cal/t.cal*100)+'%';$('macros').innerHTML=[['PROTEIN',m.pro,p().protein],['CARBS',m.carb,p().carbs],['FAT',m.fat,p().fat]].map(([name,v,max])=>'<div class="macro"><div><b>'+name+'</b><em>'+fmt(v)+' / '+max+' g</em></div><div class="track"><i style="width:'+Math.min(100,v/(max||1)*100)+'%"></i></div></div>').join('');$('mealList').innerHTML=d.foods.length?d.foods.map((f,i)=>'<div class="history"><span><b>'+esc(f.name)+'</b><br><small>'+esc(f.meal)+' · '+fmt(f.pro)+'g protein</small></span><b>'+fmt(f.cal)+' kcal</b><button data-rfood="'+i+'">×</button></div>').join(''):'<p class="hint">Nothing logged yet. Add your first meal to get started.</p>';$('water').textContent=(d.water/1000).toFixed(2);$('waterBar').style.width=Math.min(100,d.water/3000*100)+'%';let last=s.weights.at(-1);$('latest').textContent=last?last.value:'—';$('weightHint').textContent=last?'Last logged '+last.date:'Log a weigh-in to start your trend.';$('todayActivity').innerHTML=d.activities.length?d.activities.map(a=>'<div class="activity"><span><b>'+esc(a.type)+'</b><br><small>'+a.minutes+' min '+esc(a.distance||'')+'</small></span><b>'+fmt(a.burn)+' kcal*</b></div>').join(''):'No activity logged today.';renderActivity();renderWeights();renderFavorites();$('targetOutput').innerHTML='Estimated resting energy: <b>'+fmt(t.bmr)+' kcal/day</b><br>Estimated maintenance: <b>'+fmt(t.tdee)+' kcal/day</b><br>Starting intake target: <b>'+fmt(t.cal)+' kcal/day</b><br><small>Reassess after 2–3 weeks using weight averages and training quality.</small>'}
function renderActivity(){$('activityList').innerHTML=today().activities.length?today().activities.map((a,i)=>'<div class="activity"><span><b>'+esc(a.type)+'</b><br><small>'+a.minutes+' min · '+esc(a.notes||'Session')+'</small></span><button data-ract="'+i+'">×</button></div>').join(''):'<p class="hint">No sessions recorded today.</p>'}
function renderWeights(){let w=s.weights.slice(-30);$('weightHistory').innerHTML=w.length?[...w].reverse().map(x=>'<div class="history"><span>'+x.date+'</span><b>'+x.value+' lb</b></div>').join(''):'<p class="hint">No weigh-ins yet.</p>';if(!w.length){$('chart').innerHTML='<p class="hint">Your trend will appear here.</p>';return}let lo=Math.min(...w.map(x=>x.value))-1,hi=Math.max(...w.map(x=>x.value))+1;$('chart').innerHTML=w.map(x=>'<i title="'+x.value+' lb" style="height:'+Math.max(8,(x.value-lo)/(hi-lo)*100)+'%"></i>').join('');$('firstWeight').textContent=w[0].value+' lb';$('currentWeight').textContent=w.at(-1).value+' lb';let diff=w.at(-1).value-w[0].value;$('change').textContent=(diff>0?'+':'')+diff.toFixed(1)+' lb'}
function renderFavorites(){$('favorites').innerHTML=s.favorites.length?s.favorites.map((f,i)=>'<div class="result"><span><b>'+esc(f.name)+'</b><small>'+fmt(f.cal)+' kcal · '+fmt(f.pro)+'g protein</small></span><button data-fav="'+i+'">Add</button></div>').join(''):'<p class="hint">Your saved foods appear here after logging them.</p>'}
function go(id){document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id===id));const parent={dashboard:'dashboard',food:'food',plan:'food',training:'training',strength:'training',garmin:'garmin',load:'garmin',tests:'garmin',progress:'garmin',settings:'settings',program:'training'}[id]||id;document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('selected',x.dataset.tab===parent));document.querySelectorAll('.section-nav').forEach(nav=>nav.querySelectorAll('[data-go]').forEach(b=>b.classList.toggle('active',b.dataset.go===id)));scrollTo({top:0,behavior:'smooth'})}document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>go(b.dataset.tab));document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));$('settingsBtn').onclick=()=>go('settings');
document.addEventListener('click',e=>{let w=e.target.closest('[data-water]');if(w){today().water=Math.max(0,today().water+n(w.dataset.water));save();render()}let f=e.target.closest('[data-rfood]');if(f){today().foods.splice(n(f.dataset.rfood),1);save();render()}let a=e.target.closest('[data-ract]');if(a){today().activities.splice(n(a.dataset.ract),1);save();render()}let v=e.target.closest('[data-fav]');if(v){today().foods.push({...s.favorites[n(v.dataset.fav)],meal:'Snack'});save();render();toast('Saved food added')}});
$('foodForm').onsubmit=e=>{e.preventDefault();let f={name:$('foodName').value.trim(),cal:n($('foodCal').value),pro:n($('foodPro').value),carb:n($('foodCarb').value),fat:n($('foodFat').value),meal:$('mealType').value};today().foods.push(f);if(!s.favorites.some(x=>x.name.toLowerCase()===f.name.toLowerCase()))s.favorites.push(f);save();e.target.reset();$('foodPro').value=$('foodCarb').value=$('foodFat').value=0;render();toast('Meal logged')};
$('activityForm').onsubmit=e=>{e.preventDefault();today().activities.push({type:$('actType').value,minutes:n($('actMin').value),burn:n($('actBurn').value),distance:$('actDistance').value,load:$('actLoad').value,notes:$('actNotes').value});save();e.target.reset();render();toast('Training saved')};
$('weightForm').onsubmit=e=>{e.preventDefault();let value=n($('weightInput').value);s.weights.push({date:day(),value});p().weight=value;save();e.target.reset();render();toast('Weigh-in saved')};
function fill(){let x=p();for(let [id,key] of Object.entries({feet:'feet',inches:'inches',age:'age',sex:'sex',currentWt:'weight',goalWt:'goal',activity:'activity',pace:'pace',proteinTarget:'protein'}))$(id).value=x[key]}fill();
$('settingsForm').onsubmit=e=>{e.preventDefault();Object.assign(p(),{feet:n($('feet').value),inches:n($('inches').value),age:n($('age').value),sex:$('sex').value,weight:n($('currentWt').value),goal:n($('goalWt').value),activity:n($('activity').value),pace:n($('pace').value),protein:n($('proteinTarget').value)});let t=targets();p().carbs=Math.max(100,Math.round((t.cal-p().protein*4-p().fat*9)/4));p().fat=Math.round(p().weight*.35);save();render();toast('Targets updated')};
async function search(){let q=$('foodSearch').value.trim();if(!q)return;$('results').innerHTML='<p class="hint">Searching…</p>';try{let r=await fetch('https://world.openfoodfacts.org/cgi/search.pl?search_terms='+encodeURIComponent(q)+'&search_simple=1&action=process&json=1&page_size=8');if(!r.ok)throw 0;let d=await r.json(),items=(d.products||[]).filter(x=>x.product_name&&x.nutriments).slice(0,8);window.foundFoods=items.map(x=>{let z=x.nutriments||{};return{name:x.product_name,cal:Math.round(z['energy-kcal_100g']||0),pro:Math.round(z.proteins_100g||0),carb:Math.round(z.carbohydrates_100g||0),fat:Math.round(z.fat_100g||0),meal:'Snack'}});$('results').innerHTML=window.foundFoods.length?window.foundFoods.map((f,i)=>'<div class="result"><span><b>'+esc(f.name)+'</b><small>Per 100g · '+f.cal+' kcal · P '+f.pro+'g · C '+f.carb+'g · F '+f.fat+'g</small></span><button data-found="'+i+'">Add</button></div>').join(''):'<p class="hint">No matches. Try another search or add manually.</p>'}catch{$('results').innerHTML='<p class="hint">Food search unavailable. Check connection or use manual entry.</p>'}}
$('searchBtn').onclick=search;$('foodSearch').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search()}};$('results').onclick=e=>{let b=e.target.closest('[data-found]');if(b){today().foods.push(window.foundFoods[n(b.dataset.found)]);save();render();toast('Added per 100g — adjust serving if needed')}};render();
const ON_VERSION='1.0.13';
const versionStatus=document.getElementById('onVersionStatus');
const refreshButton=document.getElementById('onRefreshApp');
const versionLabel=document.getElementById('onInstalledVersion');
if(versionLabel)versionLabel.textContent='v'+ON_VERSION;
async function checkONVersion(){
  if(!versionStatus)return null;
  try{
    const response=await fetch('./version.json?check='+Date.now(),{cache:'no-store'});
    if(!response.ok)throw new Error('Version check unavailable');
    const latest=await response.json();
    const newest=String(latest.version||ON_VERSION);
    versionStatus.textContent=newest===ON_VERSION?'You’re running the latest version (v'+ON_VERSION+').':'Update available: v'+newest+' · This device: v'+ON_VERSION+'. Tap Refresh ON.';
    return newest;
  }catch{
    versionStatus.textContent='Could not check the latest version. Your installed version is v'+ON_VERSION+'.';
    return null;
  }
}
if('serviceWorker'in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(window.onRefreshWaiting){window.onRefreshWaiting=false;location.reload()}
  });
  addEventListener('load',async()=>{
    try{
      const reg=await navigator.serviceWorker.register('./sw.js?v=1.0.13',{updateViaCache:'none'});
      await reg.update();
      await checkONVersion();
    }catch{await checkONVersion()}
  });
}
if(refreshButton)refreshButton.addEventListener('click',async()=>{
  refreshButton.disabled=true;
  refreshButton.textContent='Checking…';
  window.onRefreshWaiting=true;
  let reloading=false;
  try{
    const newest=await checkONVersion();
    if(!('serviceWorker'in navigator))throw new Error('Service workers are unavailable in this browser');
    const reg=await navigator.serviceWorker.register('./sw.js?v=1.0.13',{updateViaCache:'none'});
    await reg.update();
    let worker=reg.waiting||reg.installing;
    if(worker){
      if(worker.state!=='installed'&&worker.state!=='activated'){
        refreshButton.textContent='Installing update…';
        await new Promise((resolve,reject)=>{
          let timeout=setTimeout(()=>finish(new Error('The update took too long to install')),25000);
          const finish=error=>{
            clearTimeout(timeout);
            worker.removeEventListener('statechange',onState);
            error?reject(error):resolve();
          };
          const onState=()=>{
            if(worker.state==='installed'||worker.state==='activated')finish();
            else if(worker.state==='redundant')finish(new Error('The update could not be installed'));
          };
          worker.addEventListener('statechange',onState);
          onState();
        });
      }
      const waiting=reg.waiting||(worker.state==='installed'?worker:null);
      if(waiting){
        refreshButton.textContent='Activating update…';
        const changed=new Promise(resolve=>{
          if(!navigator.serviceWorker.controller){resolve();return}
          navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true});
        });
        waiting.postMessage({type:'SKIP_WAITING'});
        await Promise.race([changed,new Promise(resolve=>setTimeout(resolve,12000))]);
        reloading=true;
        window.onRefreshWaiting=false;
        location.reload();
        return;
      }
    }
    window.onRefreshWaiting=false;
    if(newest&&newest!==ON_VERSION){
      versionStatus.textContent='Version '+newest+' is published, but this browser has not installed it yet. Open ON in Safari, leave it open briefly, then tap Refresh ON again.';
    }else{
      versionStatus.textContent='ON is up to date (v'+ON_VERSION+'). Reloading the app…';
      reloading=true;
      location.reload();
    }
  }catch(error){
    window.onRefreshWaiting=false;
    versionStatus.textContent='Refresh hit a snag: '+error.message+'. Your saved data is safe. Try opening ON in Safari and refreshing once more.';
  }finally{
    if(!reloading){
      refreshButton.disabled=false;
      refreshButton.textContent='↻ Check for updates / Refresh ON';
    }
  }
});
