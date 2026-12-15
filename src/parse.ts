// ========================================
// PARSE.TS | Validera extern data
// ========================================

// Gränsen. Här går datan utifrån över till appens egna typer.
//
// In kommer unknown: svaret från fetch, och det som låg i localStorage.
// Ut kommer typerna från types.ts, eller ett besked om att datan inte gick att använda.
//
// Gränsen gör två saker:
//
//   1. Kontrollerar. Är det ett objekt? Finns fälten? Har de rätt typ?
//      Det är här dina type guards bor.
//
//   2. Översätter. Datan utifrån byggs om till appens språk.
//      Ta bara med det appen använder, och ge det appens egna namn.
//
// Ingen annan fil läser rådata. Allt innanför gränsen litar på typerna,
// och behöver därför inte kontrollera något en gång till.

// import type importerar endast typdefinitioner.
import type { ListItem, ParsedList } from "./types";

// ---------- Exemplet ----------
//
// Exemplet känner bara igen evenemang, och tar bara med id och titel.
// Prova ?source=trasig och ?source=sl och se vad gränsen säger.
//
// Två beslut är redan tagna här. Är de rätt för din app?
//   - Saknas hela listan kastas ett fel, och appen visar felläget.
//   - Är en enda rad trasig hoppas den över, och resten visas.

// #1 Validera hela listan
// data (parameter) är okontrollerad data från api.ts.
// ParsedList är funktionens returtyp.
// Exemplet hanterar events, men jag ska senare anpassa
// detta till departures från SL:s API.
//
// Saknas hela listan kastas ett fel.
// Är en enskild rad felaktig hoppas den över.
// Kan testas med ?source=trasig och ?source=sl.
export function parseList(data: unknown): ParsedList {
  // Kontrollerar att data är ett objekt och inte null.
  if (typeof data !== "object" || data === null) {
    throw new Error("datan är inte ett objekt");
  }
  // Kontrollerar att events finns och är en array.
  if (!("events" in data) || !Array.isArray(data.events)) {
    throw new Error("datan innehåller ingen lista med evenemang");
  }

  // Array.isArray säger bara att det är en lista, inte vad som ligger i den.
  // Jag vet att det är en array, men inte vad den innehåller.
  const rawItems: unknown[] = data.events;

  // Här samlar jag godkända objekt.
  const items: ListItem[] = [];
  // Räknar antalet objekt som inte klarar valideringen.
  let skipped = 0;

  // Kontrollerar varje objekt med hjälp av parseItem().
  for (const raw of rawItems) {
    const item = parseItem(raw);
    if (item === null) {
      skipped += 1;
    } else {
      items.push(item);
    }
  }

  return { items, skipped };
}

// #2 Validera ett enskilt objekt
// raw (parameter) är ett okontrollerat värde från arrayen.
// ListItem | null betyder att jag returnerar ett godkänt
// objekt eller null om valideringen misslyckas.
// Narrowing innebär att jag stegvis begränsar möjliga typer.
// Behöver inte exporteras eftersom den bara används här.
// Kontrollerar en rad och översätter den. Lämnar tillbaka null om raden inte går att använda.
function parseItem(raw: unknown): ListItem | null {
  if (typeof raw !== "object" || raw === null) return null;
  if (!("id" in raw) || typeof raw.id !== "number") return null;
  if (!("title" in raw) || typeof raw.title !== "string") return null;

  // Skapar ett nytt objekt med bara de fält appen behöver.
  // Bara det appen använder följer med in. Resten av datan stannar utanför.
  return { id: raw.id, title: raw.title };
}

// ========================================
// ---------- Funktionernas ansvar ----------
// parseList() – Validerar hela listan.
// parseItem() – Validerar varje enskilt objekt.

// ---------- Begrepp & syntax ----------
// unknown         = Okänd typ, måste kontrolleras innan användning.
// typeof          = Kontrollerar värdets typ.
// !               = Logiskt inte (NOT).
// !==             = Är strikt inte lika med.
// ||              = Eller (OR).
// in              = Kontrollerar om en egenskap finns i objektet.
// Array.isArray() = Kontrollerar om värdet är en array.
// for...of        = Loopar igenom värden.
// import type     = Importerar enbart typdefinitioner.
// Narrowing       = Begränsar möjliga typer genom kontroller.
// throw new Error = Avbryter funktionen och kastar ett fel.
// | = Union type, värdet kan ha en av flera typer.
// ========================================
