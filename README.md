# Metro | Hinner jag?

## Om appen

En pendlarapp byggd i TypeScript utan ramverk som hämtar avgångar från SL och räknar ut om jag hinner med utifrån min gångtid till hållplatsen.

Användaren kan söka efter hållplatser, spara dem med individuell gångtid och se om man hinner, behöver springa eller missar en avgång. Sparade hållplatser finns kvar även när sidan laddas om.

**Publicerad app:** [Metro | Hinner jag?](https://u06-hinner-jag.netlify.app)

**Kör lokalt:**

```bash
npm install
npm run dev
```

## Plan

### Ursprunglig plan

1. **Inspektera API-svaret och skapa egna typer:** Hämta avgångar med `?source=sl` och definiera typer i `src/types.ts`.
2. **Uppdatera gränsen i `src/parse.ts`:** Kontrollera datan från SL och översätta den till appens egna typer.
3. **Visa avgångar på sidan:** Rita ut linje, destination, tid och eventuella förseningar i `src/render.ts`.
4. **Söka och spara hållplatser samt beräkna om jag hinner:** Söka hållplatser via `sites.json`, spara hållplats och gångtid i `localStorage` och beräkna om användaren hinner med avgången.
5. **Publicera appen:** Lägga ut sidan på nätet.

### Vad som förändrades

Jag följde i stort sett min ursprungliga plan. I början hade jag svårt att sätta mig in i hela uppgiften, så jag tog hjälp av AI för att bryta ner mina issues i mindre delmål och göra arbetet mer hanterbart.

I och med att jag har en bakgrund inom UX ville jag också göra appen mer användbar. Jag lade därför extra tid på designen, hur många avgångar som visas samtidigt och en länk till Google Maps för att hjälpa användaren uppskatta sin gångtid. Google Maps-länken är i nuläget begränsad till Odenplan.

## Typerna i min app

### Datans väg

`main.ts` är den fil som kopplar ihop appens olika delar. I `api.ts` hämtas data från SL:s API med `async/await` och returneras som `unknown`. I `types.ts` har jag definierat appens egna typer som TypeScript använder vid typkontrollen. I `parse.ts` kontrolleras och omvandlas den externa datan vid runtime så att den passar mina egna typer. Ett exempel är hur SL:s `scheduled`, `expected` och `state` omvandlas till min egen `DepartureStatus`, vilket gör det enklare att hantera olika statusar i appen. Genom `parseList` och `parseItem` kan jag hoppa över enskilda ogiltiga avgångar utan att hela listan behöver förstöras. I `main.ts` hanteras sedan state, filtrering och anrop till rendering. I `render.ts` används gångtidsberäkningen från `logic.ts` och DOM-element skapas för att visa resultatet för användaren.

### De sju delarna

#### 1. Egna typer

Jag har valt att använda `type` genomgående i projektet för att hålla det konsekvent. Både `type` och `interface` kan användas för att beskriva objekt, men `type` kan även användas för att definiera unions och intersections. En skillnad är att `interface` stödjer declaration merging, vilket innebär att flera deklarationer med samma namn kan slås ihop.

[Kod: types.ts](src/types.ts)

#### 2. Discriminated union

Jag använder en discriminated union i `DepartureStatus` för att skilja mellan avgångar som är i tid, försenade eller inställda. Egenskapen `kind` avgör vilken status avgången har, och det är endast försenade avgångar som innehåller `minutes`. I `render.ts` använder jag en `switch` tillsammans med `assertNever` för att säkerställa att alla alternativ hanteras.

[Kod: types.ts](src/types.ts)  
[Kod: parse.ts](src/parse.ts)  
[Kod: render.ts](src/render.ts)

#### 3. Type guards

I `parse.ts` använder jag egna type guards för att kontrollera data som kommer in som `unknown`. Ett exempel är `isSite`, som kontrollerar att värdet innehåller ett giltigt `id` och `name`. Genom `value is Site` får TypeScript information om vilken typ värdet har om funktionen returnerar `true`. I `isSavedSite` återanvänder jag samma kontroll och kontrollerar även `walkingMinutes`.

[Kod: parse.ts](src/parse.ts)

#### 4. Import type

Jag använder `import type` när jag importerar mina egna typer från `types.ts`. Det gör det tydligt att jag importerar en typ och inte en funktion eller ett värde som används vid runtime. Typimporterna försvinner när TypeScript omvandlas till JavaScript.

[Kod: parse.ts](src/parse.ts)  
[Kod: main.ts](src/main.ts)

#### 5. Intersection

Jag använder en intersection i `SavedSites` för att återanvända typen `Site` och lägga till `walkingMinutes`. På så sätt behöver jag inte definiera `id` och `name` på nytt. Det gör också koden enklare att underhålla om jag skulle behöva ändra typen `Site` i framtiden.

[Kod: types.ts](src/types.ts)

#### 6. Generics

Jag använder den generiska typen `ParsedList<T>` för att återanvända samma struktur för olika typer av listor. Egenskapen `items` är en array av den typ som skickas in som `T`, medan `skipped` håller reda på antalet ogiltiga objekt. Jag använder `ParsedList<Departure>` och `ParsedList<SavedSites>` istället för att skapa två separata typer med samma struktur.

[Kod: types.ts](src/types.ts)  
[Kod: parse.ts](src/parse.ts)

#### 7. Utility types

Jag använder `Readonly` i typen `Site` för att TypeScript ska säga ifrån om jag försöker ändra hållplatsens `id` eller `name`. Det är en kontroll som sker vid typkontrollen och inte vid runtime. Jag använder även `Record<string, string>` i `render.ts` för att koppla olika tunnelbanelinjer till sina respektive färger. Linjenumren är objektets nycklar och färgerna är dess värden, där båda har typen `string`.

[Kod: types.ts](src/types.ts)  
[Kod: render.ts](src/render.ts)

### tsconfig.json

Inställningarna i `tsconfig.json` fanns redan i startrepot. Under arbetets gång har jag börjat förstå mer om hur de påverkar min kod.

- **`strict`:** Aktiverar striktare typkontroll och hjälper mig att upptäcka typfel, exempelvis när ett värde kan vara `null` eller `undefined`.
- **`noUnusedParameters`:** Gör att TypeScript säger till om jag har en parameter i en funktion som inte används.
- **`verbatimModuleSyntax`:** Gör skillnaden mellan typimporter och vanliga importer tydlig. Importer med `import type` tas bort när koden omvandlas till JavaScript, medan vanliga importer behålls.

[Kod: tsconfig.json](tsconfig.json)

## Reflektion

### Bugg som TypeScript hittade

Ett exempel var när jag arbetade med gångtiden och skulle få `walkingMinutes` att fungera tillsammans med de olika funktionerna. Jag fick felkoden TS2304 eftersom TypeScript inte hittade variabeln i funktionens scope, och TS6133 eftersom en parameter var deklarerad men inte användes. För att lösa det behövde jag förstå var värdet fanns och hur det skulle skickas vidare mellan funktionerna.

Något jag upplevde flera gånger under projektet var att en ändring kunde skapa en kedjereaktion mellan `main.ts`, `types.ts`, `parse.ts` och `render.ts`. I början tyckte jag att TypeScript innebar mycket extra kod, framför allt kring funktioner, parametrar och returtyper.

Under projektets gång har jag börjat förstå hur typerna hjälper mig att upptäcka problem innan programmet körs.

### Bugg jag hittade med DevTools

När jag arbetade med att byta mellan sparade hållplatser behövde jag felsöka kopplingen mellan den valda hållplatsen och API-anropet. Genom Network-fliken i DevTools kunde jag kontrollera Request URL och se vilket hållplats-ID som skickades till SL:s API. Jag använde även Preview och Headers för att undersöka anropet och svaret.

Jag arbetade sedan med att koppla API-anropet till den aktiva hållplatsen och säkerställa att ett tidigare API-svar inte skriver över avgångarna för en nyvald hållplats.

Tidigare har jag främst känt mig bekväm med Console, men under det här projektet har jag även fått en bättre förståelse för Network och Application. Framför allt har det varit lärorikt att undersöka och ändra data i `localStorage`, eftersom jag inte arbetat lika mycket med det i tidigare gruppuppgifter.

### Vad jag skulle göra annorlunda nästa gång

Det största problemet i början var att uppgiften kändes överväldigande när jag inte hade delat upp den i mindre delar. När jag började arbeta med issues blev det lättare att fokusera på en sak i taget.

Nästa gång skulle jag skapa issues och mindre delmål tidigare. Jag skulle också försöka fördela arbetet över fler dagar för att undvika tidspressen som uppstod mot slutet, då vi även hade en gruppuppgift parallellt.

En annan reflektion är hur jag ska balansera min UX-bakgrund med utvecklingsarbetet. När jag arbetar själv ser jag det som en fördel att kunna tänka på både design och utveckling. I ett större projekt behöver jag däremot kunna hålla mig till uppgiftens omfattning och prioritera bort vissa idéer, även om jag själv tycker att de skulle förbättra produkten.

Det här är mitt första individuella projekt där jag har arbetat med TypeScript från planering till en färdig och publicerad app. Framför allt har jag fått en bättre förståelse för hur ett TypeScript-projekt byggs upp, hur de olika filerna samspelar och hur typerna hjälper mig genom utvecklingsprocessen.
