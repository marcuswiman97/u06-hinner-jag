// ========================================
// API.TS | Hämta extern data
// ========================================

// Hämtar extern data som unknown eftersom jag
// ännu inte vet om datan är korrekt.
// Valideringen sker senare i parse.ts.

// #1 Välj datakälla
// source (parameter) avgör vilken URL jag hämtar data från.
// site (parameter) är ID:t för hållplatsen.
// Switch/case fungerar ungefär som if/else if/else.
// Default körs om inget case matchar.
// På sikt kommer SL vara min huvudsakliga datakälla.
// source och site hämtas från URL-parametrarna i main.ts.
// ?source=sl väljer SL som datakälla.
// ?site=1002 väljer Centralen som hållplats.
export function urlFor(source: string | null, site: string): string {
  switch (source) {
    case "test":
      // Riktiga avgångar från SL. Byt hållplats med ?site=
      return "/data/sl-test.json";

    case "trasig":
      // Samma avgångar, men några av dem är trasiga. Bra för att testa din kontroll.
      return "/data/sl-trasig.json";

    case "empty":
      return "/data/sl-empty.json";

    case "broken":
      // En fil som inte finns. Bra för att testa felläget.
      return "/data/finns-inte.json";

    case "sl":
    default:
      return `https://transport.integration.sl.se/v1/sites/${encodeURIComponent(
        site
      )}/departures`;
  }
}

// #2 Simulera väntetid
// Gör att jag kan testa appens laddningsläge.
// Promise<void> betyder att jag väntar utan att få tillbaka ett värde.
// Behöver inte exporteras eftersom funktionen bara används i denna fil.
// Standardvärdet är 800 ms och bestäms i main.ts.
// Med ?latency=3000 kan jag testa 3 sekunders väntetid.
// ms är parametern som tar emot latency från fetchJson().
function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// #3 Hämta JSON-data
// Tar emot en URL och en väntetid i millisekunder.
// Async/await låter mig pausa funktionen utan att blockera resten av appen.
// Promise<unknown> betyder att funktionen returnerar
// ett Promise vars resultat har typen unknown.
// Omvandlar JSON till JavaScript-data.
// Datan är fortfarande unknown och måste valideras i parse.ts.
export async function fetchJson(
  url: string,
  latency: number
): Promise<unknown> {
  await wait(latency);

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  // Vites utvecklingsserver svarar med index.html när en fil saknas. Det är inte data.
  if (!response.headers.get("content-type")?.includes("json")) {
    throw new Error("svaret är inte JSON");
  }

  const data: unknown = await response.json();
  return data;
}
