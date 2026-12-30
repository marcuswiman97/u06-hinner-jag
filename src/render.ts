// RENDER.TS | Omvandlar validerad data till DOM-element.

import type { Departure, SavedSites, Site } from "./types";
import { calculateWalkingResult } from "./logic";

// Säkerställer att alla varianter av DepartureStatus hanteras.
function assertNever(value: never): never {
  throw new Error(`Oväntad avgångstatus: ${JSON.stringify(value)}`);
}

// Kopplar tunnelbanelinjer till respektive färg.
const LINE_COLORS: Record<string, string> = {
  "10": "blue",
  "11": "blue",
  "13": "red",
  "14": "red",
  "17": "green",
  "18": "green",
  "19": "green",
};

function departureToElement(
  departure: Departure,
  walkingMinutes: number | null
): HTMLLIElement {
  const li = document.createElement("li");
  li.className = "departure";
  let walkingStatus: HTMLSpanElement | null = null;

  // Gångstatus visas endast när gångtid och avgångstid finns
  // och avgången inte är inställd.
  if (
    walkingMinutes !== null &&
    departure.expected !== null &&
    departure.status.kind !== "cancelled"
  ) {
    const minutesLeft = (departure.expected - Date.now()) / 60_000;
    const result = calculateWalkingResult(minutesLeft, walkingMinutes);

    walkingStatus = document.createElement("span");
    walkingStatus.className = `walking-status walking-status--${result.toLowerCase()}`;
    walkingStatus.textContent = result;
  }

  const line = document.createElement("span");
  line.className = "line";

  const color = LINE_COLORS[departure.line];

  if (color) {
    line.classList.add(color);
  }

  line.textContent = departure.line;

  const destination = document.createElement("strong");

  // Extern text ska inte tolkas som HTML.
  destination.textContent = departure.destination;

  const display = document.createElement("div");
  display.textContent = departure.display;

  switch (departure.status.kind) {
    case "delayed":
      const delay = document.createElement("small");
      delay.className = "delay";
      delay.textContent = `Försenad ${Math.ceil(departure.status.minutes)} min`;
      display.append(delay);
      break;
    case "onTime":
      break;
    case "cancelled":
      display.textContent = "Inställd";
      break;
    default:
      assertNever(departure.status);
  }

  li.append(line, destination, display);

  if (walkingStatus !== null) {
    li.append(walkingStatus);
  }

  return li;
}

export function renderList(
  listEl: HTMLElement,
  departures: Departure[],
  walkingMinutes: number | null
): void {
  if (departures.length === 0) {
    listEl.replaceChildren();
    return;
  }

  listEl.replaceChildren(
    ...departures.map((departure) =>
      departureToElement(departure, walkingMinutes)
    )
  );
}

export function renderSearchResults(
  container: HTMLElement,
  sites: Site[],
  onSelect: (site: Site) => void
): void {
  container.replaceChildren();

  if (sites.length === 0) {
    const empty = document.createElement("li");
    empty.className = "search__empty";
    empty.textContent = "Inga hållplatser att visa.";
    container.replaceChildren(empty);
    return;
  }

  let selectedButton: HTMLButtonElement | null = null;

  sites.forEach((site) => {
    const li = document.createElement("li");
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = site.name;
    li.append(button);
    container.append(li);
    button.setAttribute("aria-pressed", "false");

    // Markerar vald sökträff och förmedlar valet till hjälpmedel.
    button.addEventListener("click", () => {
      selectedButton?.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-pressed", "true");
      selectedButton = button;
      onSelect(site);
    });
  });
}

export function renderSavedSites(
  container: HTMLElement,
  sites: SavedSites[],
  activeSiteId: number | null,
  onSelect: (site: SavedSites) => void,
  onRemove: (id: number) => void
): void {
  container.replaceChildren();

  if (sites.length === 0) {
    const empty = document.createElement("li");
    empty.className = "search__empty";
    empty.textContent = "Inga hållplatser att visa.";
    container.replaceChildren(empty);
    return;
  }

  sites.forEach((site) => {
    const li = document.createElement("li");
    const button = document.createElement("button");
    const removeButton = document.createElement("button");
    const name = document.createElement("span");
    const time = document.createElement("small");

    button.type = "button";

    if (site.id === activeSiteId) {
      button.setAttribute("aria-current", "true");
    }

    name.textContent = site.name;
    time.textContent = `${site.walkingMinutes} min`;

    button.setAttribute(
      "aria-label",
      `${site.name}, ${site.walkingMinutes} minuters gångtid`
    );

    button.append(name, time);

    removeButton.type = "button";
    removeButton.className = "remove-stop";
    removeButton.setAttribute("aria-label", `Ta bort ${site.name}`);

    li.append(button, removeButton);
    container.append(li);

    button.addEventListener("click", () => {
      onSelect(site);
    });

    removeButton.addEventListener("click", () => {
      onRemove(site.id);
    });
  });
}
