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
  await c.database().ref(room+"/app/shared").set({items:{i1:{name:"Test",price:2}},pubs:{pub1:{name:"Test pub",t:1}},ed:{e1:{year:"2026",n:1,no:1,t:1,pubs:{pub1:{t:1}}}},cans:{c1:{name:"Can"}},cm:{n:1,slots:{s1:true}}});
 });
 const app=room+"/app",order={i:"i1",name:"Test",price:2,t:1};
 const cat=app+"/shared";
 const item={name:"Test nový",price:2.5,type:"b",show:false,t:2};
 await assertFails(write(alice,cat+"/items/i2",item));
 await assertSucceeds(write(owner,cat+"/items/i2",item));
 await assertFails(write(alice,app+"/private/p1/orders/hidden",{i:"i2",name:"Test nový",price:2.5,t:2}));
 await assertSucceeds(write(admin,cat+"/items/i2/price",3.5));
 await assertFails(write(alice,cat+"/items/i2/price",1));
 await assertFails(write(owner,cat+"/items/i2/price",-2));
 await assertFails(write(owner,cat+"/items/i2/ic","not-an-icon"));
 await assertFails(write(owner,cat+"/items/i2",null));
 await assertSucceeds(write(owner,cat+"/items/i2/show",true));
 await assertSucceeds(write(owner,cat+"/pubs/pub2",{name:"Test pub 2",area:"Test",t:2}));
 await assertFails(write(alice,cat+"/pubs/pub2/name","Fake"));
 await assertSucceeds(write(owner,cat+"/pubs/pub2/beers/b1",{name:"Test beer",t:1}));
 await assertFails(write(owner,cat+"/pubs/pub2",null));
 await assertSucceeds(write(owner,cat+"/cans/c2",{name:"Test can 2",t:2,vol:"500",abv:"4,7"}));
 await assertFails(write(alice,cat+"/cans/c2/name","Fake"));
 await assertSucceeds(write(owner,cat+"/ed/e2",{year:"2027",n:1,no:2,t:2,vo:false}));
 await assertSucceeds(write(admin,cat+"/ed/e2/pubs/pub2",{t:1,beer:"Test beer"}));
 await assertFails(write(alice,cat+"/ed/e2/pubs/pub2/beer","Fake"));
 await assertSucceeds(write(alice,cat+"/ed/e2/miss/p1","pub2"));
 await assertFails(write(bob,cat+"/ed/e2/miss/p1","pub2"));
 await assertFails(write(alice,cat+"/ed/e2/miss/p1","missing"));
 await assertSucceeds(write(owner,cat+"/ed/e2/lock",true));
 await assertFails(write(alice,cat+"/ed/e2/miss/p1",null));

 await assertFails(read(dbAnon,app+"/shared"));
 await assertFails(read(outsider,app+"/shared"));
 await assertSucceeds(read(alice,app+"/shared"));
 await assertFails(read(alice,app));
 await assertSucceeds(write(alice,app+"/shared/rt/e1/pub1/pivo/p1",4));
 await assertFails(write(alice,app+"/shared/rt/e1/pub1/pivo/p2",4));
 await assertFails(write(alice,app+"/shared/rt/e1/pub1/invalid/p1",4));

 await assertSucceeds(write(alice,app+"/shared/roster/p1",{name:"Test A"}));
 await assertFails(write(alice,app+"/shared/roster/p1",{name:"Fake"}));
 await assertSucceeds(write(owner,app+"/shared/ed/e2/lock",false));
 await assertSucceeds(write(owner,app+"/shared/ed/e2/vo",true));
 await assertSucceeds(write(alice,app+"/shared/ballots/e2/p1",{s1:"pub2"}));
 await assertFails(write(alice,app+"/shared/ballots/e2/p1",{s2:"pub2"}));
 await assertFails(write(alice,app+"/shared/ballots/e2/p1","pub2"));
 await assertFails(write(bob,app+"/shared/ballots/e2/p1",{s1:"pub2"}));
 await assertSucceeds(write(owner,app+"/shared/ed/e2/vo",false));
 await assertFails(write(alice,app+"/shared/ballots/e2/p1",null));
 await assertSucceeds(write(owner,app+"/answers/s1","c2"));
 await assertSucceeds(read(owner,app+"/answers"));
 await assertFails(read(alice,app+"/answers"));
 await assertFails(write(alice,app+"/answers/s1","c2"));
 const photo={d:"data:image/jpeg;base64,AAAA",t:1};
 await assertSucceeds(owner.ref(app).update({"photos/e2":photo,"shared/ed/e2/ph":1}));
 await assertSucceeds(read(alice,app+"/photos/e2"));
 await assertFails(read(outsider,app+"/photos/e2"));
 await assertFails(write(alice,app+"/photos/e2",photo));
 await assertSucceeds(write(alice,app+"/shared/cv/s1/p1/chut",5));
 await assertFails(write(alice,app+"/shared/cv/s2/p1/chut",5));
 await assertFails(write(alice,app+"/shared/cm/lock",true));
 await assertSucceeds(write(owner,app+"/shared/cm/lock",true));
 await assertFails(write(alice,app+"/shared/cv/s1/p1/chut",2));
 await assertSucceeds(read(alice,app+"/answers"));
 await assertFails(write(owner,app+"/answers/s1","c2"));
 await assertSucceeds(write(alice,app+"/private/p1/orders/o1",order));
 await assertFails(write(alice,app+"/private/p1/orders/o2",{...order,price:0}));
 await assertFails(read(bob,app+"/private/p1"));
 await assertFails(read(owner,app+"/private/p1"));
 await assertFails(write(bob,app+"/private/p1/orders/o2",order));
 await assertFails(write(alice,app+"/private/p1/orders",null));
 await assertSucceeds(write(alice,app+"/private/p1/orders/o1",null));
 // Group roster / scoped orders and atomic recorded payments.
 const shared=app+"/shared";
 const person={name:"Test A",mid:"p1",t:1};
 await assertSucceeds(write(alice,shared+"/people/p1",person));
 await assertFails(write(bob,shared+"/people/p1",{...person,name:"Wrong"}));
 await assertSucceeds(write(bob,shared+"/people/p2",{name:"Test B",mid:"p2",t:1}));
 await assertSucceeds(write(alice,shared+"/orders/p1/g1",order));
 await assertFails(write(bob,shared+"/orders/p1/g2",order));
 await assertSucceeds(write(owner,shared+"/orders/p1/g2",order));
 await assertSucceeds(read(bob,shared+"/orders/p1"));
 await assertFails(write(alice,shared+"/orders/p1",null));
 const receipt={k:"g",p:"p1",nm:"Test A",t0:1,t1:2,tot:2,lines:{0:{n:"Test",c:1,s:2}},orderIds:{g1:true}};
 await assertFails(write(alice,shared+"/groupHistory/p1/g1",receipt)); // must delete source order in same atomic write
 await assertFails(alice.ref(app).update({"shared/groupHistory/p1/g1":{...receipt,orderIds:{g1:true,g2:true}},"shared/orders/p1/g1":null})); // every listed source must be removed
 await assertSucceeds(alice.ref(app).update({"shared/groupHistory/p1/g1":receipt,"shared/orders/p1/g1":null}));
 await assertFails(alice.ref(app).update({"shared/groupHistory/p1/g1":receipt,"shared/orders/p1/g1":null}));
 const remaining=await read(alice,shared+"/orders/p1/g2");
 if(!remaining.exists())throw Error("Concurrent/unsettled order vanished");
 await assertFails(write(alice,shared+"/groupHistory/p1/g1",null));
 await assertFails(write(bob,shared+"/orders/p1/g2",null));
 await assertSucceeds(write(alice,app+"/private/p1/orders/i1",order));
 const individual={k:"i",o:"p1",nm:"",t0:1,t1:2,tot:2,lines:{0:{n:"Test",c:1,s:2}},orderIds:{i1:true}};
 await assertFails(write(alice,app+"/private/p1/history/i1",individual));
 await assertSucceeds(alice.ref(app).update({"private/p1/history/i1":individual,"private/p1/orders/i1":null}));
 await assertFails(write(alice,app+"/private/p1/history/i1",null));
 await assertFails(read(bob,app+"/private/p1/history"));
 await assertFails(read(owner,app+"/private/p1/history"));
 await assertFails(write(alice,shared+"/meta/accountPlace","Test"));
 await assertSucceeds(write(owner,shared+"/meta/accountPlace","Test"));
 console.log("Auth, group accounts, and atomic settlement rules: all assertions passed.");
}finally{await env.cleanup()}
