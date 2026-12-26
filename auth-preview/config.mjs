// Paste ONLY the public web SDK config of a newly created TEST Firebase project.
// Do not use any production database or service-account credentials.
// See README.md. With null the preview intentionally will not sign in.
export const testConfig = null;
export function validateTestConfig(config){
 if(!config || typeof config !== "object")throw new Error("Chýba konfigurácia samostatného testovacieho projektu.");
 for(const key of ["apiKey","authDomain","databaseURL","projectId","appId","testProjectId"]){
  if(typeof config[key]!=="string"||!config[key].trim()||config[key].includes("REPLACE"))throw new Error("Neúplná konfigurácia testu.");
 }
 if(config.projectId!==config.testProjectId||config.projectId==="pivny-ucet")throw new Error("Použi výhradne oddelený testovací Firebase projekt.");
 const url=new URL(config.databaseURL);
 if(url.protocol!=="https:"||url.username||url.password||url.port||url.search||url.hash||url.pathname!=="/"||!/(\.firebaseio\.com|\.firebasedatabase\.app)$/.test(url.hostname)||url.hostname==="pivny-ucet-default-rtdb.europe-west1.firebasedatabase.app")throw new Error("Produkčná alebo neplatná adresa databázy je zakázaná.");
 const dbName=url.hostname.split(".")[0];
 if(dbName!==config.projectId && dbName!==config.projectId+"-default-rtdb")throw new Error("Databáza musí byť predvolenou databázou testovacieho projektu.");
 const host=new URL("https://"+config.authDomain);
 if(config.authDomain!==config.projectId+".firebaseapp.com"||host.host!==config.authDomain||host.pathname!=="/"||host.search||host.hash||host.username||host.password||host.port)throw new Error("Neplatná prihlasovacia doména.");
 const {testProjectId,...firebaseConfig}=config;
 return firebaseConfig;
}
