import {readFileSync} from "node:fs";
import {initializeTestEnvironment,assertFails,assertSucceeds} from "@firebase/rules-unit-testing";
const env=await initializeTestEnvironment({projectId:"demo-tourdebeer-auth",database:{host:"127.0.0.1",port:9000,rules:readFileSync(new URL("./database.rules.json",import.meta.url),"utf8")}});
const room="authPilot/rooms/test";
const token={email:"test@example.invalid",email_verified:true,firebase:{sign_in_provider:"google.com"}};
const dbFor=(id,options=token)=>env.authenticatedContext(id,options).database();
const dbAnon=env.unauthenticatedContext().database();
const alice=dbFor("alice"),bob=dbFor("bob"),admin=dbFor("admin"),owner=dbFor("owner"),outsider=dbFor("outsider"),inactive=dbFor("inactive"),duplicate=dbFor("duplicate");
const unverified=dbFor("alice",{...token,email_verified:false}),password=dbFor("alice",{...token,firebase:{sign_in_provider:"password"}});
const read=(db,path)=>db.ref(path).once("value"),write=(db,path,val)=>db.ref(path).set(val);
try{
 await env.clearDatabase();
 await env.withSecurityRulesDisabled(async context=>{
  await context.database().ref(room).set({
   members:{
    alice:{active:true,profileId:"p1",role:"member"},bob:{active:true,profileId:"p2",role:"member"},
    admin:{active:true,profileId:"p3",role:"admin"},owner:{active:true,profileId:"p4",role:"owner"},
    inactive:{active:false,profileId:"p5",role:"member"},duplicate:{active:true,profileId:"p1",role:"admin"}},
   owners:{p1:"alice",p2:"bob",p3:"admin",p4:"owner",p5:"inactive"},
   profiles:{p1:{name:"Test A"},p2:{name:"Test B"},p3:{name:"Test admin"},p4:{name:"Test owner"},p5:{name:"Test inactive"}},
   settings:{ratingOpen:true},ratings:{demo:{p1:2,p2:3}}
  });
 });
 await assertFails(read(dbAnon,room+"/members/alice"));
 await assertFails(read(unverified,room+"/members/alice"));
 await assertFails(read(password,room+"/members/alice"));
 await assertSucceeds(read(alice,room+"/members/alice"));
 await assertFails(read(alice,room+"/members/bob"));
 await assertSucceeds(read(outsider,room+"/members/outsider")); // null reveals no other data
 await assertFails(read(outsider,room+"/profiles/p1"));
 await assertFails(read(inactive,room+"/profiles/p5"));
 await assertFails(read(duplicate,room+"/profiles/p1"));
 await assertFails(read(alice,room)); // no parent read
 await assertFails(read(alice,"rooms/test")); // legacy paths closed
 await assertSucceeds(read(alice,room+"/profiles/p1"));
 await assertFails(read(alice,room+"/profiles/p2"));
 await assertSucceeds(write(alice,room+"/ratings/demo/p1",4));
 await assertFails(write(alice,room+"/ratings/demo/p2",4));
 for(const bad of [0,6,2.5,"4",null,{value:4}])await assertFails(write(alice,room+"/ratings/demo/p1",bad));
 await assertFails(write(alice,room+"/members/alice/role","owner"));
 await assertFails(write(outsider,room+"/members/outsider",{active:true,profileId:"p1",role:"owner"}));
 await assertFails(write(admin,room+"/owners/p1","admin"));
 await assertFails(write(owner,room+"/members/alice/role","admin")); // provisioning stays server-only
 await assertFails(write(duplicate,room+"/settings/ratingOpen",false));
 await assertFails(write(alice,room+"/settings/ratingOpen",false));
 await assertSucceeds(write(admin,room+"/settings/ratingOpen",false));
 await assertFails(write(bob,room+"/ratings/demo/p2",5));
 await assertFails(write(admin,room+"/settings/ratingOpen",null));
 await assertSucceeds(write(owner,room+"/settings/ratingOpen",true));
 await assertSucceeds(write(bob,room+"/ratings/demo/p2",5));
 await env.withSecurityRulesDisabled(async c=>c.database().ref(room+"/members/alice/active").set(false));
 await assertFails(write(alice,room+"/ratings/demo/p1",1));
 await env.withSecurityRulesDisabled(async c=>{
  await c.database().ref(room+"/members/alice/active").set(true);
  await c.database().ref(room+"/app/shared").set({items:{i1:{name:"Test",price:2}},ed:{e1:{pubs:{pub1:{t:1}}}},cans:{c1:{name:"Can"}},cm:{n:1,slots:{s1:true}}});
 });
 const app=room+"/app",order={i:"i1",name:"Test",price:2,t:1};
 await assertFails(read(dbAnon,app+"/shared"));
 await assertFails(read(outsider,app+"/shared"));
 await assertSucceeds(read(alice,app+"/shared"));
 await assertFails(read(alice,app));
 await assertSucceeds(write(alice,app+"/shared/rt/e1/pub1/pivo/p1",4));
 await assertFails(write(alice,app+"/shared/rt/e1/pub1/pivo/p2",4));
 await assertFails(write(alice,app+"/shared/rt/e1/pub1/invalid/p1",4));
 await assertSucceeds(write(alice,app+"/shared/cv/s1/p1/chut",5));
 await assertFails(write(alice,app+"/shared/cv/s2/p1/chut",5));
 await assertFails(write(alice,app+"/shared/cm/lock",true));
 await assertSucceeds(write(owner,app+"/shared/cm/lock",true));
 await assertFails(write(alice,app+"/shared/cv/s1/p1/chut",2));
 await assertSucceeds(write(alice,app+"/private/p1/orders/o1",order));
 await assertFails(write(alice,app+"/private/p1/orders/o2",{...order,price:0}));
 await assertFails(read(bob,app+"/private/p1"));
 await assertFails(read(owner,app+"/private/p1"));
 await assertFails(write(bob,app+"/private/p1/orders/o2",order));
 await assertFails(write(alice,app+"/private/p1/orders",null));
 await assertSucceeds(write(alice,app+"/private/p1/orders/o1",null));
 console.log("Auth and integrated app rules: all assertions passed.");
}finally{await env.cleanup()}
