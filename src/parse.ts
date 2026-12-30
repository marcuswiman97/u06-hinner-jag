// PARSE.TS | Validerar och omvandlar extern data till appens egna typer.

import type {
  Departure,
  DepartureStatus,
  ParsedList,
  Site,
  SavedSites,
} from "./types";

// Saknas hela listan kastas ett fel.
// Enskilda ogiltiga avgångar hoppas över.
export function parseList(data: unknown): ParsedList<Departure> {
  if (typeof data !== "object" || data === null) {
    throw new Error("datan är inte ett objekt");
  }

  if (!("departures" in data) || !Array.isArray(data.departures)) {
    throw new Error("datan innehåller ingen lista med avgångar");
  }

  const rawItems: unknown[] = data.departures;
  const items: Departure[] = [];
  let skipped = 0;

  for (const raw of rawItems) {
    const item = parseItem(raw);
    if (item === null) {
      skipped += 1;
    } else {
      items.push(item);
    }
  }

  // Skiljer en giltig tom lista från en lista med enbart ogiltiga avgångar.
  if (rawItems.length > 0 && items.length === 0) {
    throw new Error("Alla avgångar i API-svaret var ogiltiga");
  }

  return { items, skipped };
}

// Validerar en enskild avgång och returnerar null om den är ogiltig.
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

  // Inställda avgångar hanteras först eftersom avgångstiden kan saknas.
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

  // Endast de egenskaper appen behöver följer med.
  return {
    line: raw.line.designation,
    destination: raw.destination,
    display: raw.display,
    expected,
    status,
  };
}

// Validerar listan med sökbara hållplatser.
export function parseSites(data: unknown): Site[] {
  if (!Array.isArray(data)) {
    throw new Error("Datan innehåller ingen lista av hållplatser");
  }

  return data.filter(isSite);
}

function isSite(value: unknown): value is Site {
  if (typeof value !== "object" || value === null) return false;
  if (!("id" in value) || typeof value.id !== "number") return false;
  if (value.id <= 0 || !Number.isInteger(value.id)) return false;
  if (!("name" in value) || typeof value.name !== "string") return false;
  if (value.name.trim() === "") return false;

  return true;
}

// Validerar sparade hållplatser från localStorage.
export function parseSavedSites(data: unknown): ParsedList<SavedSites> {
  if (!Array.isArray(data)) {
    throw new Error("Sparade hållplatser måste vara en lista");
  }

  const sites = data.filter(isSavedSite);
  const skipped = data.length - sites.length;

  return { items: sites, skipped };
}

// Återanvänder isSite och kontrollerar även gångtiden.
function isSavedSite(value: unknown): value is SavedSites {
  if (!isSite(value)) return false;
  if (!("walkingMinutes" in value) || typeof value.walkingMinutes !== "number")
    return false;
  if (value.walkingMinutes <= 0 || !Number.isInteger(value.walkingMinutes))
    return false;

  return true;
}
