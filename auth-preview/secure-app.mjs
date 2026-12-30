import {testConfig,validateTestConfig} from "./config.mjs";
const roles=new Set(["member","admin","owner"]);
const key=/^[A-Za-z0-9_-]{1,128}$/;
const root="authPilot/rooms/test";
const adminRoles=new Set(["admin","owner"]);
const catalogs=new Set(["items","pubs","ed","cans","cm","mem"]);

const iconKeys=new Set(["beer","small","shot","cola","bottle","gin","cocktail","wine","can","fries","bowl"]);
const str=(v,n=100,empty=false)=>typeof v==="string"&&v.length<=n&&(empty||v.trim().length>0);
const num=(v,min,max)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
const int=(v,min,max)=>num(v,min,max)&&Number.isInteger(v);
const price=v=>num(v,0,10000)&&Math.abs(v*100-Math.round(v*100))<1e-6;
const fields=(v,allowed)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).every(k=>allowed.includes(k));
function adminCatalog(a,v,s){
 const [c,id,f,sub,leaf]=a,existing=s?.[c]?.[id];
 if(c==="items"){
  if(a.length===2)return !existing&&fields(v,["name","price","type","t","show","ic"])&&str(v.name,80)&&price(v.price)&&["b","l"].includes(v.type)&&num(v.t,0,1e15)&&(!("show" in v)||typeof v.show==="boolean")&&(!("ic" in v)||iconKeys.has(v.ic));
  if(a.length!==3||!existing)return false;
  return f==="name"?str(v,80):f==="price"?price(v):f==="show"?typeof v==="boolean"||v===null:f==="ic"?v===null||iconKeys.has(v):f==="t"?num(v,0,1e15):false;
 }
 if(c==="pubs"){
  if(a.length===2)return !existing&&fields(v,["name","area","t"])&&str(v.name,80)&&str(v.area,60,true)&&num(v.t,0,1e15);
  if(!existing)return false;
  if(a.length===3)return f==="name"?str(v,80):f==="area"?str(v,60,true):f==="closed"?v===true||v===null:f==="lat"?num(v,-90,90):f==="lng"?num(v,-180,180):f==="geo"?["set","osm","approx"].includes(v):false;
  if(f==="beers"&&a.length===4)return !existing.beers?.[sub]&&fields(v,["name","t"])&&str(v.name,80)&&num(v.t,0,1e15);
  if(f==="beers"&&a.length===5&&existing.beers?.[sub])return leaf==="name"?str(v,80):leaf==="off"?v===true||v===null:leaf==="t"?num(v,0,1e15):false;
 }
 if(c==="cans"){
  if(a.length===2)return !existing&&fields(v,["name","t","vol","abv"])&&str(v.name,100)&&num(v.t,0,1e15)&&(!("vol" in v)||/^\d{1,5}$/.test(v.vol))&&(!("abv" in v)||/^\d{1,2}(?:[,.]\d{1,2})?$/.test(v.abv));
  if(!existing||a.length!==3)return false;
  return f==="name"?str(v,100):f==="vol"?v===null||typeof v==="string"&&/^\d{1,5}$/.test(v)&&Number(v)>0:f==="abv"?v===null||typeof v==="string"&&/^\d{1,2}(?:[,.]\d{1,2})?$/.test(v):false;
 }
 if(c==="ed"){
  if(a.length===2)return !existing&&fields(v,["year","n","no","vo","t","date"])&&typeof v.year==="string"&&/^\d{4}$/.test(v.year)&&int(v.n,1,40)&&int(v.no,1,1000)&&typeof v.vo==="boolean"&&num(v.t,0,1e15)&&(!("date" in v)||str(v.date,32));
  if(!existing||existing.lock===true)return false;
  if(a.length===3)return f==="n"?int(v,1,40)&&!existing.vo&&v>=Object.keys(existing.pubs||{}).length:f==="vo"?typeof v==="boolean":false;
  if(f==="pubs"&&a.length===4)return !existing.pubs?.[sub]&&!!s.pubs?.[sub]&&s.pubs[sub].closed!==true&&fields(v,["t","beer"])&&num(v.t,0,1e15)&&str(v.beer,80,true);
  if(f==="pubs"&&a.length===5&&existing.pubs?.[sub])return leaf==="t"?num(v,0,1e15):leaf==="beer"?v===null||str(v,80,true):false;
 }
 return false;
}


export function offlineWriteAllowed(obj,session){
 if(!session||!roles.has(session.role))return false;
 const id=session.profileId;
 return Object.keys(obj).length>0&&Object.keys(obj).every(p=>{
  const a=p.split("/");
  return a[0]==="ind"&&a.length===4&&a[1]===id&&a[2]==="orders"||
   a[0]==="orders"&&a.length===3&&a[1]===id||
   a[0]==="rt"&&a.length===5&&a[4]===id||
   ["cv","ct"].includes(a[0])&&a[2]===id||
   a[0]==="cp"&&a.length===2&&a[1]===id||
   a[0]==="ed"&&a.length===4&&a[2]==="miss"&&a[3]===id;
 });
}
function validBallot(v,e,s){
 if(!e||!e.vo||e.lock)return false;
 if(v===null)return true;
 if(!fields(v,Array.from({length:Math.min(40,e.n||12)},(_,i)=>"s"+(i+1))))return false;
 const p=Object.values(v);
 return p.length<=e.n&&new Set(p).size===p.length&&p.every(x=>typeof x==="string"&&key.test(x)&&s.pubs?.[x]&&!s.pubs[x].closed);
}
function validPhoto(v){return v===null||fields(v,["d","t"])&&typeof v.d==="string"&&v.d.length<=850000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.d)&&num(v.t,1,1e15)}

export function mapPatch(obj,session,shared){
 if(!session||!roles.has(session.role)||!key.test(session.profileId))throw Error("Chýba overený profil.");
 const result={},id=session.profileId,admin=adminRoles.has(session.role);
 for(const [path,value] of Object.entries(obj)){
  const a=path.split("/");if(!a.every(k=>key.test(k))||a.some(k=>k==="__proto__"||k==="constructor"||k==="prototype"))throw Error("Neplatná cesta zápisu.");
  let target="";
  if(a[0]==="rt"&&a.length===5&&a[4]===id&&["pivo","krcma","obsluha"].includes(a[3]))target="shared/"+path;
  else if(a[0]==="cv"&&a.length===4&&a[2]===id&&["chut","dizajn"].includes(a[3]))target="shared/"+path;
  else if(a[0]==="ct"&&a.length===3&&a[2]===id)target="shared/"+path;
  else if(a[0]==="ed"&&a.length===4&&a[2]==="miss"&&a[3]===id&&(value===null||typeof value==="string"&&key.test(value)))target="shared/"+path;
  else if(a[0]==="ballots"&&a.length===3&&a[2]===id&&validBallot(value,shared?.ed?.[a[1]],shared))target="shared/"+path;
  else if(admin&&a[0]==="ca"&&a.length===2&&shared?.cm?.slots?.[a[1]]===true&&!shared.cm.lock&&(value===null||typeof value==="string"&&key.test(value)&&!!shared.cans?.[value]))target="answers/"+a[1];
  else if(admin&&a[0]==="photo"&&a.length===2&&(a[1]==="cans"||shared?.ed?.[a[1]])&&validPhoto(value)){
   target="photos/"+a[1];result["shared/"+(a[1]==="cans"?"cm/ph":"ed/"+a[1]+"/ph")]=value===null?null:value.t;
  }
  else if(a[0]==="cp"&&a.length===2&&a[1]===id&&value===true)target="shared/"+path;
  else if(a[0]==="ind"&&a[1]===id&&((a.length===4&&(a[2]==="orders"||a[2]==="history"&&value!==null))||(a.length===3&&a[2]==="accountPlace")))target="private/"+id+"/"+a.slice(2).join("/");
  else if(a[0]==="people"&&a.length===2&&(a[1]===id||admin)&&value!==null)target="shared/"+path;
  else if(a[0]==="orders"&&a.length===3&&(a[1]===id||admin))target="shared/"+path;
  else if(a[0]==="groupHistory"&&a.length===3&&(a[1]===id||admin)&&value!==null)target="shared/"+path;
  else if(a[0]==="meta"&&a.length===2&&a[1]==="accountPlace"&&admin)target="shared/"+path;
  else if(admin&&a[0]==="cm"&&a.length===2&&!shared?.cm?.lock&&!Object.keys(shared?.cv||{}).length&&!Object.keys(shared?.ct||{}).length&&(a[1]==="n"?int(value,1,30):a[1]==="ok"?value===null||value===true:a[1]==="slots"?fields(value,Array.from({length:30},(_,i)=>"s"+(i+1)))&&Object.values(value).every(x=>x===true):false))target="shared/"+path;
  else if(admin&&((a[0]==="cm"&&a.length===2&&a[1]==="lock")||(a[0]==="ed"&&a.length===3&&a[2]==="lock"))&&typeof value==="boolean")target="shared/"+path;
  else if(admin&&adminCatalog(a,value,shared))target="shared/"+path;
  else if(admin&&a.length===1&&catalogs.has(a[0])&&!(shared?.[a[0]]&&Object.keys(shared[a[0]]).length))target="shared/"+path;
  if(!target)throw Error("Táto funkcia zatiaľ nie je povolená v testovacej verzii.");
  result[target]=value;
 }
 return result;
}
export async function startSecure(notify){
 const config=validateTestConfig(testConfig);
 const [appSDK,a,d]=await Promise.all([
 import("https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js"),
 import("https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js"),
 import("https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js")]);
 const app=appSDK.initializeApp(config),auth=a.getAuth(app),db=d.getDatabase(app);
 let connected=false,session=null,shared=null,privateData=null,profile=null,answers=null,answersStop=null,answersReady=false,rosterWriting=false,loaded={shared:false,private:false,profile:false},stopMember=null,stops=[],version=0,member=null;
 function emit(message){
  if(session&&loaded.shared&&loaded.private&&loaded.profile&&profile&&typeof profile.name==="string"){notify({session:{...session,name:profile.name},shared:shared||{},privateData:privateData||{},answers:answers||{},answersReady,connected});return}
  notify({session:null,message:message||"Overujem profil a testovacie dáta…"});
 }
 function dropData(){if(answersStop)answersStop();answersStop=null;answers=null;answersReady=false;rosterWriting=false;for(const stop of stops)stop();stops=[];session=null;shared=null;privateData=null;profile=null;loaded={shared:false,private:false,profile:false}}
 function ensureRoster(){
  if(!connected||!session||!profile||!loaded.shared||!loaded.profile||rosterWriting||shared?.roster?.[session.profileId]?.name===profile.name)return;
  const current=session;rosterWriting=true;
  d.set(d.ref(db,root+"/app/shared/roster/"+session.profileId),{name:profile.name}).catch(()=>{}).finally(()=>{if(session===current)rosterWriting=false});
 }
 function syncAnswers(){
  const allowed=session&&(adminRoles.has(session.role)||shared?.cm?.lock===true);
  if(!allowed){if(answersStop)answersStop();answersStop=null;answers=null;answersReady=false;return}
  if(answersStop)return;
  const current=session;
  answersStop=d.onValue(d.ref(db,root+"/app/answers"),snap=>{if(session===current){answers=snap.val();answersReady=true;emit()}},()=>{if(session===current){answers=null;answersReady=false;emit()}});
 }
 function clear(){version++;if(stopMember)stopMember();stopMember=null;dropData();member=null}
 d.onValue(d.ref(db,".info/connected"),snap=>{connected=snap.val()===true;ensureRoster();emit(connected?"Overujem profil…":"Bez internetu – najprv musíš byť prihlásený.")});
 a.onAuthStateChanged(auth,user=>{
  clear();if(!user){emit("Najprv sa prihlás cez Google.");return}
  const v=version,uid=user.uid;
  stopMember=d.onValue(d.ref(db,root+"/members/"+uid),snap=>{
   if(v!==version||auth.currentUser?.uid!==uid)return;dropData();member=snap.val();
   if(!member||member.active!==true||typeof member.profileId!=="string"||!key.test(member.profileId)||!roles.has(member.role)){emit("Profil zatiaľ nepriradil správca.");return}
   session={uid,profileId:member.profileId,role:member.role};const current=session;
   const alive=()=>v===version&&current===session&&auth.currentUser?.uid===uid;
   const fail=()=>{if(alive()){dropData();emit("Prístup zamietnutý alebo zrušený.")}};
   const watch=(path,field,callback)=>stops.push(d.onValue(d.ref(db,path),s=>{if(alive()){callback(s.val());loaded[field]=true;if(field==="shared")syncAnswers();ensureRoster();emit()}},fail));
   watch(root+"/profiles/"+session.profileId,"profile",x=>profile=x);
   watch(root+"/app/shared","shared",x=>shared=x);
   watch(root+"/app/private/"+session.profileId,"private",x=>privateData=x);
  },()=>{dropData();emit("Členstvo sa nepodarilo overiť.")});
 });
 return {
  write(obj){if(!session||!profile||!loaded.shared||!loaded.private||auth.currentUser?.uid!==session.uid)throw Error("Najprv sa prihlás.");if(!connected&&!offlineWriteAllowed(obj,session))throw Error("Táto funkcia vyžaduje internet.");if(Object.keys(obj).some(p=>p.startsWith("ca/"))&&!answersReady)throw Error("Počkaj na načítanie správnych odpovedí.");const patch=mapPatch(obj,session,shared);return d.update(d.ref(db,root+"/app"),patch)},
  async readPhoto(id){if(!session||!connected||!key.test(id))throw Error("Fotky vyžadujú internet.");const current=session,snap=await d.get(d.ref(db,root+"/app/photos/"+id));if(session!==current)throw Error("Profil sa zmenil.");const value=snap.val();return validPhoto(value)?value:null},
  refresh(){emit()},
  async logout(){await a.signOut(auth);location.href="./index.html"}
 };
}
