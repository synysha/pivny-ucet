// Build only membership/profile mapping for administrator review; no network or writes.
const key=/^[A-Za-z0-9_-]{1,128}$/;
const roles=new Set(["member","admin","owner"]);
export function planMemberships(existing,approved){
 if(!existing||typeof existing!=="object"||Array.isArray(existing)||!Array.isArray(approved)||!approved.length)throw Error("Chýbajú profily alebo schválené priradenia.");
 const members=Object.create(null),owners=Object.create(null),profiles=Object.create(null);
 let ownerCount=0;
 for(const row of approved){
  const {uid,profileId,role}=row||{};
  if(typeof uid!=="string"||typeof profileId!=="string"||!key.test(uid)||!key.test(profileId)||!roles.has(role))throw Error("Neplatné priradenie.");
  if(Object.hasOwn(members,uid)||Object.hasOwn(owners,profileId))throw Error("Duplicitný účet Google alebo profil.");
  const old=Object.hasOwn(existing,profileId)?existing[profileId]:null;
  if(!old||old.hidden||old.inactive||typeof old.name!=="string"||!old.name.trim())throw Error("Profil neexistuje alebo nie je aktívny: "+profileId);
  members[uid]={profileId,role,active:true};owners[profileId]=uid;profiles[profileId]={name:old.name};if(role==="owner")ownerCount++;
 }
 if(ownerCount!==1)throw Error("Priradenie musí mať práve jedného majiteľa.");
 return {members,owners,profiles};
}
