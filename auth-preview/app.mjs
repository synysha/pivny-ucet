import {testConfig,validateTestConfig} from "./config.mjs";
const $=id=>document.getElementById(id);
const show=(id,visible)=>{$(id).hidden=!visible};
const message=text=>{$("message").textContent=text};
const roomPattern=/^[a-z0-9_-]{1,60}$/;
const keyPattern=/^[a-zA-Z0-9_-]{1,128}$/;
const roles={member:"Používateľ",admin:"Administrátor",owner:"Majiteľ"};
let auth,db,authSDK,dbSDK,user=null,connected=false,generation=0,memberStop=null,roomStops=[],current=null,score=null,ratingOpen=null,writing=false,signing=false;
function stopRoomData(){for(const stop of roomStops)stop();roomStops=[];current=null;score=null;ratingOpen=null;writing=false;show("profile",false);show("rating",false);show("admin",false);$("profileName").textContent="";$("profileId").textContent="";$("role").textContent="";paintControls()}
function resetRoom(){generation++;if(memberStop)memberStop();memberStop=null;stopRoomData();$("memberStatus").textContent="Čaká sa na pripojenie."}
function paintControls(){
 const ready=!!(current&&current.profileReady&&connected&&!writing);
 for(const button of $("scores").querySelectorAll("button")){button.disabled=!ready||ratingOpen!==true;button.setAttribute("aria-pressed",String(Number(button.dataset.score)===score))}
 $("ratingStatus").textContent=ratingOpen===false?"Hodnotenie je zamknuté.":!connected?"Bez internetu – test vyžaduje pripojenie.":score===null?"Zatiaľ bez hodnotenia.":"Tvoje hodnotenie: "+score;
 $("toggle").disabled=!ready||typeof ratingOpen!=="boolean";
 $("toggle").textContent=ratingOpen===true?"Zamknúť test hodnotenia":"Odomknúť test hodnotenia";
}
function mapValid(m){return !!(m&&m.active===true&&keyPattern.test(m.profileId)&&typeof m.profileId==="string"&&Object.hasOwn(roles,m.role))}
function connectRoom(){
 if(!user||!connected){message("Na overenie členstva je potrebný internet.");return}
 const room=$("room").value.trim().toLowerCase();
 if(!roomPattern.test(room)){message("Zadaj platný kód miestnosti.");return}
 resetRoom();
 const version=generation,uid=user.uid,base="authPilot/rooms/"+room;
 $("memberStatus").textContent="Overujem členstvo…";
 const valid=()=>version===generation&&user?.uid===uid;
 memberStop=dbSDK.onValue(dbSDK.ref(db,base+"/members/"+uid),snapshot=>{
  if(!valid())return;stopRoomData();
  const m=snapshot.val();
  if(!mapValid(m)){$("memberStatus").textContent="Profil ešte nepriradil správca alebo členstvo nie je aktívne.";return}
  current={room,uid,base,profileId:m.profileId,role:m.role,profileReady:false};
  const session=current;
  const alive=()=>valid()&&current===session;
  const fail=()=>{if(!alive())return;stopRoomData();$("memberStatus").textContent="Prístup zamietnutý alebo zrušený. Kontaktuj správcu."};
  roomStops.push(dbSDK.onValue(dbSDK.ref(db,base+"/profiles/"+m.profileId),p=>{
   if(!alive())return;
   const data=p.val();if(!data||typeof data.name!=="string"||!data.name){fail();return}
   session.profileReady=true;
   $("profileName").textContent=data.name;$("profileId").textContent=m.profileId;$("role").textContent=roles[m.role];
   $("memberStatus").textContent="Profil overený.";show("profile",true);show("rating",true);show("admin",m.role==="admin"||m.role==="owner");paintControls();
  },fail));
  roomStops.push(dbSDK.onValue(dbSDK.ref(db,base+"/settings/ratingOpen"),s=>{if(alive()){ratingOpen=s.val();paintControls()}},fail));
  roomStops.push(dbSDK.onValue(dbSDK.ref(db,base+"/ratings/demo/"+m.profileId),s=>{if(alive()){score=s.val();paintControls()}},fail));
 },()=>{if(valid()){stopRoomData();$("memberStatus").textContent="Členstvo sa nepodarilo overiť."}});
}
async function submitScore(n){
 const session=current;if(!session||!session.profileReady||!connected||ratingOpen!==true||writing||!Number.isInteger(n)||n<1||n>5)return;
 writing=true;paintControls();
 try{await dbSDK.set(dbSDK.ref(db,session.base+"/ratings/demo/"+session.profileId),n);if(current===session)message("Hodnotenie uložené na testovacom serveri.")}
 catch{if(current===session)message("Zápis zamietnutý alebo pripojenie zlyhalo.")}
 finally{if(current===session){writing=false;paintControls()}}
}
async function toggleRating(){
 const session=current;if(!session||!session.profileReady||!connected||writing||!["admin","owner"].includes(session.role)||typeof ratingOpen!=="boolean")return;
 writing=true;paintControls();
 try{await dbSDK.set(dbSDK.ref(db,session.base+"/settings/ratingOpen"),!ratingOpen);if(current===session)message("Testovacie nastavenie uložené.")}
 catch{if(current===session)message("Zápis nastavenia zamietnutý.")}
 finally{if(current===session){writing=false;paintControls()}}
}
async function start(){
 try{
  const config=validateTestConfig(testConfig);
  const [appSDK,a,d]=await Promise.all([
   import("https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js"),
   import("https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js"),
   import("https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js")
  ]);
  authSDK=a;dbSDK=d;const app=appSDK.initializeApp(config);auth=a.getAuth(app);db=d.getDatabase(app);
  await a.setPersistence(auth,a.browserLocalPersistence);
  d.onValue(d.ref(db,".info/connected"),s=>{connected=s.val()===true;paintControls();if(connected&&user&&!memberStop)connectRoom();if(!connected&&user)message("Bez internetu – skúšobná verzia neukladá zmeny offline.")});
  a.onAuthStateChanged(auth,u=>{
   resetRoom();user=u;show("login",!u);show("account",!!u);show("roomCard",!!u);
   $("email").textContent=u?.email||"";$("uid").textContent=u?.uid||"";
   if(u){message("Prihlásený Google účet.");if(connected)connectRoom()}else{message("Prihlás sa vlastným účtom Google.");$("google").disabled=false}
  },()=>{resetRoom();user=null;show("login",true);show("account",false);show("roomCard",false);message("Prihlásenie sa nepodarilo overiť.")});
  $("google").disabled=false;message("Prihlás sa vlastným účtom Google.");
 }catch(e){message(e instanceof Error&&e.message.includes("konfiguráci")?e.message:"Testovacie prihlásenie zatiaľ nie je pripravené. Skontroluj konfiguráciu a pripojenie.");$("google").disabled=true}
}
$("google").addEventListener("click",async()=>{
 if(!auth||signing)return;signing=true;$("google").disabled=true;message("Otváram Google prihlásenie…");
 try{const provider=new authSDK.GoogleAuthProvider();provider.setCustomParameters({prompt:"select_account"});await authSDK.signInWithPopup(auth,provider)}
 catch(e){message(e?.code==="auth/popup-blocked"?"Prehliadač zablokoval prihlasovacie okno. Otvor test v Safari alebo Chrome.":e?.code==="auth/unauthorized-domain"?"Doménu musí povoliť správca Firebase.":"Prihlásenie sa nedokončilo. Skús znova.")}
 finally{signing=false;$("google").disabled=false}
});
$("logout").addEventListener("click",async()=>{if(!auth||writing)return;$("logout").disabled=true;try{await authSDK.signOut(auth)}catch{message("Odhlásenie zlyhalo. Skús znova.")}finally{$("logout").disabled=false}});
$("roomForm").addEventListener("submit",e=>{e.preventDefault();if(!writing)connectRoom()});
$("scores").addEventListener("click",e=>{const b=e.target.closest("button[data-score]");if(b)submitScore(Number(b.dataset.score))});
$("toggle").addEventListener("click",toggleRating);
start();
