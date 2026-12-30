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
//byter ut ListItem mot Departure
import type {
  Departure,
  DepartureStatus,
  ParsedList,
  Site,
  SavedSites,
} from "./types";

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
export function parseList(data: unknown): ParsedList<Departure> {
  // Kontrollerar att data är ett objekt och inte null.
  if (typeof data !== "object" || data === null) {
    throw new Error("datan är inte ett objekt");
  }
  // Kontrollerar att departures finns och är en array.
  //Byter ut events mot departures
  if (!("departures" in data) || !Array.isArray(data.departures)) {
    throw new Error("datan innehåller ingen lista med avgångar");
  }

  // Array.isArray säger bara att det är en lista, inte vad som ligger i den.
  // Jag vet att det är en array, men inte vad den innehåller.
  //Byter ut events mot departures
  const rawItems: unknown[] = data.departures;

  // Här samlar jag godkända objekt.
  //Byter ut ListItem mot departures
  const items: Departure[] = [];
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

  if (rawItems.length > 0 && items.length === 0) {
    throw new Error("Alla avgångar i API-svaret var ogiltiga");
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
//Byter ut ListItem mot departures
function parseItem(raw: unknown): Departure | null {
  let status: DepartureStatus;
  let expected: number | null = null;

  if (typeof raw !== "object" || raw === null) return null;
  if (!("line" in raw) || typeof raw.line !== "object" || raw.line === null)
    return null;
  if (!("designation" in raw.line) || typeof raw.line.designation !== "string")
    return null;
  if (!("destination" in raw) || typeof raw.destination !== "string")
    return null;
  if (!("display" in raw) || typeof raw.display !== "string") return null;
  if (!("state" in raw) || typeof raw.state !== "string") return null;
  if (raw.state === "CANCELLED") {
    status = { kind: "cancelled" };
  } else {
    if (!("scheduled" in raw) || typeof raw.scheduled !== "string") return null;
    if (!("expected" in raw) || typeof raw.expected !== "string") return null;
    const scheduled = Date.parse(raw.scheduled);
    expected = Date.parse(raw.expected);
    if (Number.isNaN(scheduled) || Number.isNaN(expected)) return null;
    const minutes = (expected - scheduled) / 60_000;
    if (minutes > 0) {
      status = { kind: "delayed", minutes };
    } else {
      status = { kind: "onTime" };
    }
  }

  // Skapar ett nytt objekt med bara de fält appen behöver.
  // Bara det appen använder följer med in. Resten av datan stannar utanför.
  return {
    line: raw.line.designation,
    destination: raw.destination,
    display: raw.display,
    expected,
    status,
  };
}

//returnerar en lista av hållplatser
export function parseSites(data: unknown): Site[] {
  if (!Array.isArray(data)) {
    throw new Error("Datan innehåller ingen lista av hållplatser");
  }
  return data.filter(isSite);
}

//typeguard för site
function isSite(value: unknown): value is Site {
  if (typeof value !== "object" || value === null) return false;
  if (!("id" in value) || typeof value.id !== "number") return false;
  if (value.id <= 0 || !Number.isInteger(value.id)) return false;
  if (!("name" in value) || typeof value.name !== "string") return false;
  if (value.name.trim() === "") return false;

  return true;
}

// Parse = att läsa, tolka och omvandla rådata
export function parseSavedSites(data: unknown): ParsedList<SavedSites> {
  // Säkerställer att datan är en riktig lista (array) och inte ett vanligt objekt
  if (!Array.isArray(data)) {
    throw new Error("Sparade hållplatser måste vara en lista");
  }

  const sites = data.filter(isSavedSite);
  const skipped = data.length - sites.length;

  return { items: sites, skipped };
}

function isSavedSite(value: unknown): value is SavedSites {
  if (!isSite(value)) return false;
  if (!("walkingMinutes" in value) || typeof value.walkingMinutes !== "number")
    return false;
  if (value.walkingMinutes <= 0 || !Number.isInteger(value.walkingMinutes))
    return false;

  return true;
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
