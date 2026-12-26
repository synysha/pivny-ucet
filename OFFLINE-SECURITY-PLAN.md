# TourDeBeer – offline beta, zálohy a zabezpečenie

## Stav
Táto vetva je návrh na testovanie; nenasadzovať do produkcie pred vytvorením zálohy a overením na oddelenej Firebase databáze. Produkčné pravidlá, účty ani databáza neboli zmenené.

### Offline
- App shell je po úspešnej online návšteve uložený service workerom; Firebase a fotografie sa v Cache Storage neukladajú.
- Lokálny snapshot miestnosti a fronta zmien sú uložené v localStorage, oddelene podľa adresy databázy a miestnosti. Nejde o zálohu databázy. Pri vymazaní dát webu môže používateľ prísť o neodoslané zmeny.
- Zápis sa ukladá pred potvrdením v UI; fronta sa spracuje po návrate pripojenia alebo pri návrate do aplikácie. Offline sú povolené vybrané jednotlivé objednávky, hodnotenia a miesto účtu; mazanie celých účtov, platenie, konfigurácia a fotografie vyžadujú internet.
- Podmienené REST PUT s ETag na úrovni miestnosti zabraňuje prepísaniu súbežnej zmeny medzi GET a PUT. Pri nezhode pôvodného stavu sa fronta zastaví; užívateľ môže exportovať neodoslané položky na manuálne porovnanie. Nezlučujeme automaticky zmeny objednávok z viacerých zariadení. Pred nasadením treba dopracovať používateľské riešenie konfliktov a prejsť na užšie transakcie s novými pravidlami prístupu.
- Web Locks bráni dvom kartám zapisovať do spoločnej lokálnej fronty. Bez podpory Web Locks beta zápis nepovolí. iOS: synchronizácia sa neočakáva, pokiaľ je webová aplikácia úplne zatvorená.
- **Súkromie:** cache obsahuje pôvodný snapshot celej miestnosti vrátane údajov, ktoré doterajšia aplikácia stiahne. Pred produkčným nasadením rozdeliť verejné a osobné údaje, ukladať minimum potrebné pre prihláseného používateľa a odstrániť starý model PIN/hash.
- Test: `node tests/offline-logic.test.cjs`. Jednotkové testy nekomunikujú s Firebase.
- Integračný test na samostatnej databáze: otvorenie PWA online, odpojenie siete, pridajte objednávku i hodnotenie, zatvorte a znovu otvorte PWA, obnovte sieť, overte server a žiadne duplikáty. Testujte dvojité kliknutie, platbu na druhom telefóne počas offline režimu, konflikt hodnotenia, odmietnutý zápis, plné úložisko, dve karty, migrácie a iPhone Safari / PWA. Overiť dostupnosť ETag hlavičky cez CORS. Testujte fotografie zvlášť.

## Automatické zálohy
1. Firebase Console → Realtime Database → Data → Export JSON; bezpečne uložiť mimo repozitára pred každou migráciou.
2. Na pláne Blaze: Realtime Database → Backups → nastaviť dennú automatickú zálohu (dáta aj pravidlá) do súkromného Cloud Storage bucketu, napr. 30-dňová retencia. Úložisko môže byť spoplatnené. Stav a obnovu treba overiť na testovacej databáze.
3. Na pláne Spark je potrebný externý zabezpečený plánovaný proces, ak užívateľ nechce Blaze. Nezverejňovať súkromné JSON zálohy ani servisné kľúče v GitHube.
4. Zdroj: https://firebase.google.com/docs/database/backups

## Profily a administrátori
Aktuálne sa profil vyberá zo zoznamu a administrátor sa overuje v klientovi porovnaním lokálnej hodnoty a hash-u v meta. To nie je spoľahlivá autentifikácia. Nevieme potvrdiť aktívne pravidlá bez prístupu ku konzole.
1. V testovacom Firebase projekte nastaviť Authentication (napr. Google alebo e-mail/heslo).
2. Vytvoriť mapovanie existujúcich ID profilov na overené Firebase Auth UID; priradenie vykoná dôveryhodný administrátor, nie samotný klient. Zachovať všetky pôvodné ID a referencie.
3. Oddeliť spoločné údaje miestnosti, osobné objednávky a správu rolí. Firebase Realtime Database Rules musia obmedziť prístup podľa členstva a auth.uid. Rolu admin prideľovať len dôveryhodným backendom (napr. admin custom claim / serverom spravované členstvo).
4. Prispôsobiť REST/SDK čítanie a písanie tak, aby neposielalo celé súkromné podstromy každému používateľovi; prenos iba s platným ID tokenom. Neuložiť PIN ani servisný tajný kľúč do aplikácie.
5. Otestovať anonymného používateľa, nečlena, člena, iného člena a administrátora (čítanie, zápis, zmena rolí, mazanie, fotky). Pred zmenou živých pravidiel mať overené obnovenie zálohy a plán návratu.
6. Zdroje: https://firebase.google.com/docs/rules/rules-and-auth a https://firebase.google.com/docs/reference/rest/database#conditional-requests
