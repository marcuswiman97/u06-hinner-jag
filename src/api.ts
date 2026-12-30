// API.TS | Hämtar extern data som unknown.
// Valideringen sker i parse.ts.

// #1 Välj datakälla
export function urlFor(source: string | null, site: string): string {
  switch (source) {
    case "test":
      return "/data/sl-test.json";

    case "trasig":
      return "/data/sl-trasig.json";

    case "empty":
      return "/data/sl-empty.json";

    case "broken":
      return "/data/finns-inte.json";

    case "sl":
    default:
      return `https://transport.integration.sl.se/v1/sites/${encodeURIComponent(
        site
      )}/departures`;
  }
}

// #2 Simulera väntetid för att testa laddningsläget
function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// #3 Hämta JSON-data
export async function fetchJson(
  url: string,
  latency: number
): Promise<unknown> {
  await wait(latency);

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  // Vite kan returnera index.html när en fil saknas.
  if (!response.headers.get("content-type")?.includes("json")) {
    throw new Error("svaret är inte JSON");
  }

  const data: unknown = await response.json();
  return data;
}
