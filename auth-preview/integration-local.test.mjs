import assert from "node:assert/strict";
import {mapPatch,offlineWriteAllowed} from "./secure-app.mjs";
const member={profileId:"p1",role:"member"},owner={profileId:"p1",role:"owner"};
assert.deepEqual(mapPatch({"rt/e1/p1/pivo/p1":4},member,{}),{"shared/rt/e1/p1/pivo/p1":4});
assert.deepEqual(mapPatch({"cv/s1/p1/chut":2,"cp/p1":true},member,{}),{"shared/cv/s1/p1/chut":2,"shared/cp/p1":true});
assert.deepEqual(mapPatch({"ind/p1/orders/o1":null},member,{}),{"private/p1/orders/o1":null});
assert.throws(()=>mapPatch({"ind/p2/orders/o1":null},member,{}));
assert.throws(()=>mapPatch({"rt/e1/p1/pivo/p2":4},member,{}));
assert.throws(()=>mapPatch({"cm/lock":true},member,{}));
assert.deepEqual(mapPatch({"cm/lock":true},owner,{}),{"shared/cm/lock":true});
assert.throws(()=>mapPatch({"items":{}},member,{}));
assert.throws(()=>mapPatch({"items":{}},owner,{items:{i1:{}}}));
assert.throws(()=>mapPatch({"ind/p1/orders":null},owner,{})); // no whole-account deletion
assert.throws(()=>mapPatch({"meta/apin":"1234"},owner,{}));
assert.throws(()=>mapPatch({"members/p1/role":"owner"},owner,{}));
assert.deepEqual(mapPatch({"people/p1":{name:"A"},"orders/p1/g1":null,"groupHistory/p1/g1":{k:"g"}},member,{}),{"shared/people/p1":{name:"A"},"shared/orders/p1/g1":null,"shared/groupHistory/p1/g1":{k:"g"}});
assert.throws(()=>mapPatch({"orders/p2/o1":null},member,{}));
assert.deepEqual(mapPatch({"orders/p2/o1":null},owner,{}),{"shared/orders/p2/o1":null});
assert.throws(()=>mapPatch({"groupHistory/p1/g1":null},owner,{}));
assert.throws(()=>mapPatch({"orders/p1":null},owner,{}));
assert.deepEqual(mapPatch({"ind/p1/history/i1":{k:"i"}},member,{}),{"private/p1/history/i1":{k:"i"}});
assert.throws(()=>mapPatch({"ind/p2/history/i1":{k:"i"}},owner,{}));


const catalog={items:{i1:{name:"Test",price:2}},pubs:{p1:{name:"Krčma",beers:{b1:{name:"Pivo",t:1}}}},ed:{e1:{year:"2026",n:1,pubs:{p1:{t:1}}}},cans:{c1:{name:"Test"}}};
const edits=[["items/i2",{name:"Nová položka",price:0,type:"b",show:false,t:1}],["items/i1/price",1.25],["items/i1/show",false],["items/i1/ic","beer"],["pubs/p2",{name:"Test B",area:"",t:2}],["pubs/p1/beers/b1/name","Zmena"],["ed/e2",{year:"2027",no:2,n:3,t:1,vo:false}],["ed/e1/pubs/p1/beer","Test"],["cans/c2",{name:"Test",t:3,vol:"500",abv:"4,7"}]];
for(const [p,v] of edits){
 assert.deepEqual(mapPatch({[p]:v},owner,catalog),{["shared/"+p]:v});
 assert.deepEqual(mapPatch({[p]:v},{...owner,role:"admin"},catalog),{["shared/"+p]:v});
 assert.throws(()=>mapPatch({[p]:v},member,catalog));
}
for(const [p,v] of [["items/i1/price",-1],["items/i1/price",1.234],["items/i1/ic","invalid"],["items/i1",null],["pubs/p1",null],["ed/e1",null],["cans/c1",null],["items/i1/extra","bad"]])assert.throws(()=>mapPatch({[p]:v},owner,catalog));
assert.throws(()=>mapPatch({"ed/e1/pubs/p1/beer":"Zmena"},owner,{...catalog,ed:{e1:{...catalog.ed.e1,lock:true}}}));
assert.deepEqual(mapPatch({"ed/e1/miss/p1":"p1"},member,catalog),{"shared/ed/e1/miss/p1":"p1"});
assert.throws(()=>mapPatch({"ed/e1/miss/p2":"p1"},member,catalog));
console.log("Integrated path, catalog role and validation assertions passed.");

const voting={...catalog,ed:{e1:{...catalog.ed.e1,vo:true}},cm:{slots:{s1:true}}};
assert.deepEqual(mapPatch({"ballots/e1/p1":{s1:"p1"}},member,voting),{"shared/ballots/e1/p1":{s1:"p1"}});
assert.throws(()=>mapPatch({"ballots/e1/p1":{s2:"p1"}},member,voting));
assert.throws(()=>mapPatch({"ballots/e1/p2":{s1:"p1"}},member,voting));
assert.throws(()=>mapPatch({"ballots/e1/p1":{s1:"p1"}},member,catalog));
assert.deepEqual(mapPatch({"ca/s1":"c1"},owner,voting),{"answers/s1":"c1"});
assert.throws(()=>mapPatch({"ca/s1":"c1"},member,voting));
assert.throws(()=>mapPatch({"ca/s1":"c1"},owner,{...voting,cm:{slots:{s1:true},lock:true}}));
const photo={d:"data:image/jpeg;base64,AAAA",t:1};
assert.deepEqual(mapPatch({"photo/e1":photo},owner,voting),{"shared/ed/e1/ph":1,"photos/e1":photo});
assert.throws(()=>mapPatch({"photo/e1":photo},member,voting));
assert.equal(offlineWriteAllowed({"ind/p1/orders/o1":null},member),true);
assert.equal(offlineWriteAllowed({"orders/p2/o1":null},owner),false);
assert.equal(offlineWriteAllowed({"cm/lock":true},owner),false);
assert.equal(offlineWriteAllowed({"rt/e1/p1/pivo/p1":3},member),true);
console.log("Ballot, private answers, photos and offline path assertions passed.");
