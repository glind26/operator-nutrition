const APP_ORIGIN = "https://glind26.github.io";
const GARMIN_TOKEN_URL = "https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token";
const GARMIN_API = "https://personal.connectapi.garmin.com";
function cors(origin) {
  return {"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type, X-ON-Sync-Secret","Access-Control-Max-Age":"86400","Vary":"Origin"};
}
function json(data,status,origin) {
  return new Response(JSON.stringify(data),{status,headers:{...cors(origin),"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
}
function safeEqual(a,b) {
  if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;
  let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;
}
const validDate=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||"");
async function getToken(env) {
  const r=await fetch(GARMIN_TOKEN_URL,{method:"POST",headers:{"Authorization":"ApiKey "+env.GARMIN_API_KEY,"Accept":"*/*"},redirect:"follow"});
  const body=(await r.text()).trim();
  if(!r.ok)throw new Error("Garmin authentication failed (HTTP "+r.status+")");
  let token=body;try{const p=JSON.parse(body);token=p.access_token||p.accessToken||p.token||body}catch{}
  if(!token||token==="[object Object]")throw new Error("Garmin did not return an access token");
  return token;
}
async function getGarminJson(token,path) {
  const r=await fetch(GARMIN_API+path,{headers:{"Authorization":"Bearer "+token,"Accept":"application/json"},redirect:"follow"});
  const body=await r.text();if(!r.ok)throw new Error("Garmin HTTP "+r.status);
  if(!body)return null;try{return JSON.parse(body)}catch{throw new Error("Garmin returned unreadable data")}
}
function dates(body,days=45) {
  const endDate=validDate(body.endDate)?body.endDate:new Date().toISOString().slice(0,10);
  const startDate=validDate(body.startDate)?body.startDate:new Date(Date.now()-days*86400000).toISOString().slice(0,10);
  return {startDate,endDate};
}
export default {
  async fetch(request,env) {
    const origin=request.headers.get("Origin")||"";
    if(origin!==APP_ORIGIN)return new Response("Forbidden origin",{status:403});
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors(origin)});
    const pathname=new URL(request.url).pathname;
    if(!["/sync","/health"].includes(pathname)||request.method!=="POST")return json({error:"Not found"},404,origin);
    if(!env.GARMIN_API_KEY||!env.ON_SYNC_SECRET)return json({error:"Worker secrets are not configured."},500,origin);
    if(!safeEqual(request.headers.get("X-ON-Sync-Secret")||"",env.ON_SYNC_SECRET))return json({error:"Sync password was not accepted."},401,origin);
    try {
      let body={};try{body=await request.json()}catch{}
      const token=await getToken(env);
      if(pathname==="/sync") {
        const {startDate,endDate}=dates(body,45);
        const url=new URL(GARMIN_API+"/activitylist-service/activities/search/activities");
        url.search=new URLSearchParams({start:"0",limit:"50",startDate,endDate}).toString();
        const r=await fetch(url,{headers:{"Authorization":"Bearer "+token,"Accept":"*/*"},redirect:"follow"});
        const text=await r.text();if(!r.ok)return json({error:"Garmin activity request failed (HTTP "+r.status+")."},502,origin);
        let activities;try{activities=JSON.parse(text)}catch{return json({error:"Garmin returned an unreadable activity response."},502,origin)}
        return json({activities},200,origin);
      }
      const {startDate,endDate}=dates(body,14),q=new URLSearchParams({startDate,endDate}).toString();
      const paths={
        sleep:"/sleep-service/sleep/dailySleepSummariesByDate?"+q,
        bodyBattery:"/wellness-service/wellness/bodyBattery/reports/daily?"+q,
        hrv:"/hrv-service/hrv/daily/"+startDate+"/"+endDate,
        steps:"/usersummary-service/stats/steps/daily/"+startDate+"/"+endDate,
        stress:"/usersummary-service/stats/stress/daily/"+startDate+"/"+endDate,
        hydration:"/usersummary-service/stats/hydration/daily/"+startDate+"/"+endDate,
        dailySummaries:"/usersummary-service/v2/dailysummaries?"+q,
        weight:"/weight-service/weight/range/"+startDate+"/"+endDate+"?includeAll=true",
        heartRate:"/wellness-service/wellness/dailyHeartRate?date="+endDate,
        spo2:"/wellness-service/wellness/daily/spo2acclimation/"+endDate,
        vo2Max:"/metrics-service/metrics/maxmet/daily/"+startDate+"/"+endDate,
        fitnessAge:"/fitnessage-service/fitnessage/v2/"+endDate
      };
      const entries=await Promise.all(Object.entries(paths).map(async([key,path])=>{
        try{return [key,{ok:true,data:await getGarminJson(token,path)}]}
        catch(error){return [key,{ok:false,error:String(error?.message||error)}]}
      }));
      const data=Object.fromEntries(entries),available=Object.values(data).filter(x=>x.ok&&x.data!=null).length;
      return json({startDate,endDate,generatedAt:new Date().toISOString(),available,data},200,origin);
    } catch(error) {
      return json({error:String(error?.message||"The Worker could not complete the Garmin request.")},502,origin);
    }
  }
};