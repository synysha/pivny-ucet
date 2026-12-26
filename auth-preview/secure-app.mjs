import {testConfig,validateTestConfig} from "./config.mjs";
const roles=new Set(["member","admin","owner"]);
const key=/^[A-Za-z0-9_-]{1,128}$/;
const root="authPilot/rooms/test";
const adminRoles=new Set(["admin","owner"]);
const catalogs=new Set(["items","pubs","ed","cans","cm","mem"]);
export function mapPatch(obj,session,shared){
 if(!session||!key.test(session.profileId))throw Error("Chýba overený profil.");
 const result={},id=session.profileId,admin=adminRoles.has(session.role);
 for(const [path,value] of Object.entries(obj)){
  const a=path.split("/");if(!a.every(k=>key.test(k))||a.some(k=>k==="__proto__"||k==="constructor"||k==="prototype"))throw Error("Neplatná cesta zápisu.");
  let target="";
  if(a[0]==="rt"&&a.length===5&&a[4]===id&&["pivo","krcma","obsluha"].includes(a[3]))target="shared/"+path;
  else if(a[0]==="cv"&&a.length===4&&a[2]===id&&["chut","dizajn"].includes(a[3]))target="shared/"+path;
  else if(a[0]==="ct"&&a.length===3&&a[2]===id)target="shared/"+path;
  else if(a[0]==="cp"&&a.length===2&&a[1]===id&&value===true)target="shared/"+path;
  else if(a[0]==="ind"&&a[1]===id&&((a.length===4&&(a[2]==="orders"||a[2]==="history"&&value!==null))||(a.length===3&&a[2]==="accountPlace")))target="private/"+id+"/"+a.slice(2).join("/");
  else if(a[0]==="people"&&a.length===2&&(a[1]===id||admin)&&value!==null)target="shared/"+path;
  else if(a[0]==="orders"&&a.length===3&&(a[1]===id||admin))target="shared/"+path;
  else if(a[0]==="groupHistory"&&a.length===3&&(a[1]===id||admin)&&value!==null)target="shared/"+path;
  else if(a[0]==="meta"&&a.length===2&&a[1]==="accountPlace"&&admin)target="shared/"+path;
  else if(admin&&((a[0]==="cm"&&a.length===2&&a[1]==="lock")||(a[0]==="ed"&&a.length===3&&a[2]==="lock"))&&typeof value==="boolean")target="shared/"+path;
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
 let connected=false,session=null,shared=null,privateData=null,profile=null,loaded={shared:false,private:false,profile:false},stopMember=null,stops=[],version=0,member=null;
 function emit(message){
  if(session&&loaded.shared&&loaded.private&&loaded.profile&&profile&&typeof profile.name==="string"){notify({session:{...session,name:profile.name},shared:shared||{},privateData:privateData||{},connected});return}
  notify({session:null,message:message||"Overujem profil a testovacie dáta…"});
 }
 function dropData(){for(const stop of stops)stop();stops=[];session=null;shared=null;privateData=null;profile=null;loaded={shared:false,private:false,profile:false}}
 function clear(){version++;if(stopMember)stopMember();stopMember=null;dropData();member=null}
 d.onValue(d.ref(db,".info/connected"),snap=>{connected=snap.val()===true;emit(connected?"Overujem profil…":"Bez internetu – táto verzia vyžaduje pripojenie.")});
 a.onAuthStateChanged(auth,user=>{
  clear();if(!user){emit("Najprv sa prihlás cez Google.");return}
  const v=version,uid=user.uid;
  stopMember=d.onValue(d.ref(db,root+"/members/"+uid),snap=>{
   if(v!==version||auth.currentUser?.uid!==uid)return;dropData();member=snap.val();
   if(!member||member.active!==true||typeof member.profileId!=="string"||!key.test(member.profileId)||!roles.has(member.role)){emit("Profil zatiaľ nepriradil správca.");return}
   session={uid,profileId:member.profileId,role:member.role};const current=session;
   const alive=()=>v===version&&current===session&&auth.currentUser?.uid===uid;
   const fail=()=>{if(alive()){dropData();emit("Prístup zamietnutý alebo zrušený.")}};
   const watch=(path,field,callback)=>stops.push(d.onValue(d.ref(db,path),s=>{if(alive()){callback(s.val());loaded[field]=true;emit()}},fail));
   watch(root+"/profiles/"+session.profileId,"profile",x=>profile=x);
   watch(root+"/app/shared","shared",x=>shared=x);
   watch(root+"/app/private/"+session.profileId,"private",x=>privateData=x);
  },()=>{dropData();emit("Členstvo sa nepodarilo overiť.")});
 });
 return {
  write(obj){if(!connected||!session||!profile||!loaded.shared||!loaded.private||auth.currentUser?.uid!==session.uid)throw Error("Testovacia verzia vyžaduje internet a overený profil.");const patch=mapPatch(obj,session,shared);return d.update(d.ref(db,root+"/app"),patch)},
  refresh(){emit()},
  async logout(){await a.signOut(auth);location.href="./index.html"}
 };
}
