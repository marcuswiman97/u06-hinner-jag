// ========================================
// TYPES.TS | Appens egna typer
// ========================================

// Appens egna typer. Det här är appens språk.
//
// Börja här. Innan du skriver någon annan kod: vilka saker finns i din app, och vad vet appen om dem?
//
// Skriv typerna så som DIN app vill prata om sina saker, inte så som datan råkar se ut utifrån.
// Datan utifrån är någon annans språk. Några frågor att börja med:
//
//   Min vecka     I datan betyder price: 0 gratis, och soldOut: true att det inte går att boka.
//                 Två fält som tillsammans säger en sak. Vad vill din app kalla den saken?
//
//   Hinner jag?   I datan finns scheduled, expected och state.
//                 Det din app vill veta är: går den i tid, är den sen eller är den inställd?
//
//   Båda          Vilka lägen kan appen vara i? Vad vet den i varje läge, och vad vet den inte?
//                 Vad sparar användaren, och hur hänger det ihop med det som hämtas?
//
// Alla andra filer importerar sina typer härifrån, med import type.
// När du ändrar en typ här visar kompilatorn varje ställe som måste följa med.

// ---------- Exemplet ----------
//
// Startrepot innehåller ett enda litet exempel som går hela vägen från datan till sidan.
// Det tar bara med id och titel. Följ ListItem genom parse.ts, main.ts och render.ts,
// och byt sedan ut exemplet mot dina egna typer.

// #1 ListItem
// Definierar hur ett enskilt objekt i listan ska se ut.
// Objektet måste innehålla ett id (number) och en title (string).
// Export gör att jag kan använda typen i andra filer.
// Ska senare ersättas med mina egna typer.
// En rad i listan.
//Visa nästa avgångar för en sparad hållplats: linje, destination och tid.
// export type ListItem = {
//   id: number;
//   title: string;
// };

// Site beskriver en hållplats som användaren kan söka efter.
// Jag använder namnet för att visa sökträffar och id för att
// hämta avgångar från rätt hållplats hos SL.
export type Site = {
  id: number;
  name: string;
};

// SavedSite är en variant av Site som också kräver en gångtid i minuter.
// Med & (intersection) återanvänder jag id och name från Site
// och lägger till walkingMinutes utan att ändra typen Site.
export type SavedSites = Site & {
  walkingMinutes: number;
};

// Departure beskriver en enskild avgång från en hållplats.
// I parse.ts samlar jag linje, destination, tid och status
// i ett objekt som render.ts använder för att visa en rad i listan.
export type Departure = {
  line: string; // "linje" (hämtas från SL:s line.designation)
  destination: string; // "destination" (hämtas från SL:s destination)
  display: string; // "tid" (hämtas från SL:s display, t.ex. "17:49" eller "4 min")
  expected: number | null; // Förväntad avgångstid i millisekunder. Jag jämför den med Date.now()
  status: DepartureStatus; //onTime, delayed & cancelled
};

// #2 ParsedList
// Beskriver vad parseList() returnerar efter valideringen.
// items innehåller godkända objekt av typen Departure.
// skipped innehåller antalet överhoppade objekt.
// Det gränsen lämnar tillbaka: raderna som gick att använda, och hur många som inte gick.
export type ParsedList = {
  items: Departure[];
  skipped: number;
};

export type ParsedSavedSites = {
  sites: SavedSites[];
  skipped: number;
};
// ---------- Att tänka på för Hinner jag? ----------

//#3
// SL:s API innehåller bland annat scheduled, expected och state.
// Min app behöver veta om en avgång är i tid, försenad
// eller inställd.

// Marginal = tid kvar till avgång − sparad gångtid till hållplatsen.
export type WalkingResult = "Hinner" | "Spring" | "Missar";

// Missar: marginal < 2 min
// Spring: 2 min ≤ marginal < 6 min
// Hinner: marginal ≥ 6 min
//
// Jag räknar med 2 min från hållplatsens ingång till perrongen.
// Inställda avgångar visas alltid som Inställd.
export type DepartureStatus =
  | { kind: "onTime" }
  | { kind: "delayed"; minutes: number }
  | { kind: "cancelled" };

//
// Frågor jag behöver fundera på:
// - Vilken information behöver jag om en avgång?
// - Vilken information behöver jag om en sparad hållplats?
// - Vilka lägen kan appen befinna sig i?
// - Hur representerar jag Hinner, Spring och Missar?
// - Vad behöver jag spara i localStorage?

// ========================================
// ---------- Begrepp & syntax ----------
// type        = Definierar typer för objekt, unions m.m.
// interface   = Beskriver främst strukturen hos objekt.
// export      = Gör typen tillgänglig för andra filer.
// import type = Importerar enbart typdefinitioner.
// string      = Text.
// number      = Tal.
// boolean     = true eller false.
// []          = Array av en viss typ.
// ListItem[]  = Array med objekt av typen ListItem.
// :           = Anger en typ i detta sammanhang.
// |           = Union type, flera möjliga typer.
// &           = Intersection, kombinerar flera typer.
// ?           = Egenskapen är valfri.
// readonly    = Egenskapen får inte tilldelas ett nytt värde.
// extends     = Utökar en befintlig typ eller interface.
//
// Type vs Interface:
// Båda kan beskriva objekt, men type är mer flexibelt.
// type stödjer unions, medan interface kan utökas
// genom flera deklarationer med samma namn.
//
// TypeScript-typer försvinner när koden kompileras till JavaScript.
// Därför behöver jag fortfarande validera extern data i parse.ts.
// ========================================
