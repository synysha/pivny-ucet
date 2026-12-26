# TourDeBeer – Google Authentication pilot

**Nejde o nasadenie zabezpečenia ostrej aplikácie.** Prototyp je samostatná stránka `auth-preview/index.html`, používa len testovací projekt a syntetické dáta pod `authPilot`. Konfigurácia je vyplnená pre samostatný projekt `pivny-ucet-test`. Staré `index.html`, produkčné pravidlá, účty, údaje ani plán Firebase sa nemenia. Pravidlá v tomto adresári by na produkčnom projekte zablokovali doterajšiu aplikáciu, preto ich tam nikdy nepublikovať.

## 1. Súkromný testovací projekt
1. Firebase Console → vytvoriť oddelený testovací projekt (napr. s príponou `-test`), založiť Realtime Database v locked mode, bez produkčných údajov.
2. Authentication → Sign-in method → Google → Enable; nastaviť support email.
3. Authentication → Settings → Authorized domains → povoliť presnú doménu, ktorá test hostuje. Predvolenú Firebase Hosting doménu projektu možno použiť na test.
4. Project settings → General → Your apps → Web app → SDK setup and configuration. Konfigurácia pre `pivny-ucet-test` je už doplnená. Pri inom testovacom projekte skopírovať verejný JS config do `config.mjs` (apiKey, authDomain, databaseURL, projectId, appId, ostatné hodnoty podľa konzoly, plus `testProjectId` rovný projectId). API key webového SDK nie je servisný tajný kľúč; neposielať service-account JSON, privátne kľúče, heslá ani ID tokeny.
5. Na testovacom projekte až po úspešnom teste pravidiel nahrať `database.rules.json` do Realtime Database → Rules. Root explicitne zakazuje čítanie aj zápis, povoľujú sa iba jednotlivé pilotné cesty.
6. Spustiť túto stránku cez HTTPS na povolenej doméne; nie cez file://. Overiť prihlásenie v Safari aj v PWA. Pilot používa popup (Google odporúča pre ne-Firebase Hosting ako jednu z alternatív k problémom cross-origin redirect); ak iPhone PWA blokuje popup, bude potrebná konfigurácia redirectu napr. na Firebase Hosting so správnou authDomain. Nepýtať sa používateľa na vypnutie ochrany súkromia prehliadača.

## 2. Priradenie účtu
Pri prvom prihlásení stránka zobrazí Google e-mail a Firebase UID. Používateľ bez prideleného aktívneho členstva nedostane prístup k profilu ani hodnoteniu.

Správca overí identitu účastníka mimo klientskej aplikácie a cez Firebase Console (alebo neskôr dôveryhodný backend) vloží testovací záznam do `authPilot/rooms/test`:
```json
{
  "members": {
    "FIREBASE_UID_MAJITELA": { "profileId": "test1", "role": "owner", "active": true }
  },
  "owners": { "test1": "FIREBASE_UID_MAJITELA" },
  "profiles": { "test1": { "name": "Testovací účastník" } },
  "settings": { "ratingOpen": true }
}
```
Použiť skutočný UID z Firebase Authentication → Users, nie e-mail ako kľúč a nie Google access token. Ďalšie priradenia dopĺňať bez prepísania existujúcich, UID a ID profilu musia byť jedinečné, role: member/admin/owner. Pravidlá kontrolujú aj spätnú väzbu owners (zabráni pristupovaniu pod iným profilom), aktívne členstvo, overený Google účet a interval hodnotenia. Ani majiteľ nemôže z klienta prideliť rolu alebo si zmeniť profil; toto je úmyselné, dôveryhodná správa rolí bude ďalšia fáza.

`membership-plan.mjs` obsahuje offline funkciu na prípravu priradení zo zoznamu existujúcich účastníkov a správcom schváleného prepojenia. Zachová pôvodné ID, odmietne duplicitné/prerušené mapovania a vyžaduje jedného majiteľa. Nevykonáva migráciu ani nepoužíva Firebase.

## 3. Kontroly
- `node local.test.mjs` – lokálne overenie konfigurácie a priradení.
- Skutočné testy serverových pravidiel používajú Firebase Emulator Suite; v tomto adresári nainštalovať lokálne: `npm install --no-save firebase @firebase/rules-unit-testing firebase-tools`, potom `npx firebase emulators:exec --only database --project demo-tourdebeer-auth "node rules.test.mjs"`. Používa výhradne lokálny projekt s demo identifikátorom, nie produkčné dáta.
- Testy pokrývajú anonymný prístup, neoverený či ne-Google účet, nečlena, neaktívneho a duplicitne priradeného člena, vlastný a cudzí profil, roly, neplatné hodnotenia, zamknutie a odobratie členstva. Emulátorové a reálne OAuth testy vyžadujú dostupné závislosti a konfiguráciu.
- Pilot hodnotenia je online test serverových pravidiel, nie offline produkčná fronta. Neprevádza žiadne reálne objednávky či hodnotenia.

## 4. Ďalšia fáza integrácie
- Najprv ručný export a automatické zálohy: Firebase Console → Realtime Database → Backups (Blaze) alebo navrhnúť bezpečný externý plánovaný proces pre Spark. Skontrolovať aktuálny plán v konzole. Nepublikovať exporty ani servisné kľúče do GitHubu.
- Priradiť pôvodné účastnícke ID ku Firebase UID, referencie v histórii a hodnoteniach ponechať. Odstrániť samovoľný výber cudzieho profilu a starý PIN.
- Presunúť individuálne objednávky/históriu do častí čitateľných výlučne ich majiteľom, spoločné časti sprístupniť členom; žiadne čítanie alebo PUT celého room snapshotu v autentifikovanej verzii. Prepracovať offline frontu na úzke autentifikované zápisy, izolované podľa UID; vyradiť staré lokálne snapshoty s osobnými údajmi.
- Pokryť všetky funkcie produkčnej aplikácie (objednávky, platby, hodnotenia, administrátor, fotky) samostatnými pravidlami a testami a až potom po zálohe spojiť vetvu a nasadiť.
- Dokumentácia: https://firebase.google.com/docs/auth/web/google-signin, https://firebase.google.com/docs/auth/web/redirect-best-practices, https://firebase.google.com/docs/database/security/rules-conditions, https://firebase.google.com/docs/database/backups.

## 5. Nasadenie výhradne na testovací projekt
Vo Firebase / Google Cloud Shell s prihláseným oprávneným účtom: klonovať vetvu `tourdebeer-offline-beta`, prejsť do `auth-preview`, overiť projekt `pivny-ucet-test`, a potom spustiť `firebase deploy --only hosting,database --project pivny-ucet-test`. Konfigurácia hostingu cieli explicitne na testovací site a vynecháva pravidlá, testy a dokumentáciu zo statického hostingu. Ak testovací site ešte neexistuje, dokončiť nastavenie Firebase Hosting pre testovací projekt. Nikdy tento príkaz nespúšťať pre produkčný projekt. Po úspešnom nasadení v prehliadači otvoriť `https://pivny-ucet-test.firebaseapp.com` (iba po potvrdení deploy výsledku). V Authentication → Settings overiť, že táto doména je v Authorized domains. Skôr než sa pridajú skutoční používatelia, spustiť emulátorové a prehliadačové testy; do pilotu vložiť iba syntetické dáta.

## 6. Integrované rozhranie – fáza 1
Po prihlasovaní je dostupný odkaz na `tourdebeer.html`. Používa pôvodné rozhranie TourDeBeer, výhradne testovaciu miestnosť a Google profil. Majiteľ v Nastaveniach vytvorí syntetický katalóg. Hodnotenia krčiem/plechoviek, tipovanie, individuálne objednávky a zamykanie hodnotení sú online test; server povoľuje iba vlastné hodnotenia a vlastné individuálne objednávky. Skupinový účet, platby, história, fotky, mapy, správne odpovede a kompletná konfigurácia ešte nie sú zapojené. Tipy a hodnotenia sú spoločné v rámci členstva; individuálne objednávky nie sú súčasťou spoločného snapshotu. Bez persistentnej offline fronty v autentifikovanej verzii; stará beta fronta sa nepoužíva. Nepoužívať produkčné dáta. `node integration-local.test.mjs` overuje mapovanie zápisov; serverové testy v `rules.test.mjs` (vyžadujú emulátor). Opäť publikovať aktualizované pravidlá do testovacej DB cez konzolu a nasadiť hosting. Pred produkčnou migráciou dokončiť všetky funkcie a overiť serverové pravidlá a migráciu.

## 7. Skupinový účet a história – fáza 2
Člen môže pridať vlastný overený profil do skupinového účtu, zapisovať a odpočítavať svoje objednávky, administrátor môže spravovať skupinový účet. Všetci členovia vidia skupinové účty a skupinovú históriu; individuálnu históriu vidí výhradne príslušný používateľ, ani admin ju nečíta. Pri označení zaplatenia sa jedným atomickým update zapíše záznam s identifikátormi konkrétnych objednávok a odstránia sa len tieto položky; zvyšné / novo pridané položky zostanú. Pravidlá kontrolujú existenciu a odstránenie každého uvedeného order ID; história je create-only, žiadna úprava ani mazanie. Ide o evidenciu používateľských záznamov, nie overenú finančnú transakciu; výpočet sumy sa vykonáva klientom, nie nezávislým fakturačným backendom. Záznam používa cenu a meno uložené pri objednávke; skupinové miesto upravuje admin, miesto ostáva po zaplatení. Odpočet rovným dielom a ďalšie konfiguračné funkcie sú odložené. Zaplatenie vyžaduje internet a dokončené predchádzajúce zápisy. Pred nasadením opäť spustiť emulator rules.test.mjs a prehliadačové testy; produkcia je nezmenená.
