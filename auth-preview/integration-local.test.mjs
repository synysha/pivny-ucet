import assert from "node:assert/strict";
import {mapPatch} from "./secure-app.mjs";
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
console.log("12 integrated path assertions passed.");
