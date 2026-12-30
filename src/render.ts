// ========================================
// RENDER.TS | Visa data i gränssnittet
// ========================================

// Gör om appens typer till element på sidan. Inget här hämtar, kontrollerar eller bestämmer. Det ritar bara.
//
// Filen tar emot ListItem, inte unknown. Den behöver inte fråga om titeln finns,
// för gränsen har redan lovat det.

// #1 Importera typer
//Byter ut ListItem mot Departure
import type { Departure, SavedSites, Site } from "./types";
import { calculateWalkingResult } from "./logic";

// ---------- Exemplet ----------

// #2 Skapa ett HTML-element
// item (parameter) är ett validerat objekt av typen ListItem.
// index (parameter) är objektets position i arrayen.
// HTMLLIElement är returtypen, alltså ett HTML-listelement (li).
// Behöver inte exporteras eftersom funktionen bara används här.
//Byter ut ListItem mot Departure

function assertNever(value: never): never {
  throw new Error(`Oväntad avgångstatus: ${JSON.stringify(value)}`);
}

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
  //Ta linjenumret från avgångsobjektet departure och placera det som text i HTML-elementet line.
  line.textContent = departure.line;

  const destination = document.createElement("strong");
  // textContent, inte innerHTML: texten kommer utifrån och ska aldrig tolkas som HTML.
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

// #3 Rendera hela listan
// listEl (parameter) är HTML-elementet där listan ska visas.
// items (parameter) är en array med validerade ListItem-objekt.
// void eftersom funktionen uppdaterar DOM utan att returnera ett värde.
// Anropas från render() i main.ts.
//Byter ut ListItem mot Departure
export function renderList(
  listEl: HTMLElement,
  departures: Departure[],
  walkingMinutes: number | null
): void {
  if (departures.length === 0) {
    const empty = document.createElement("li");
    empty.className = "events__empty";
    empty.textContent = "Inget att visa.";
    listEl.replaceChildren(empty);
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
  //tar bort gamla sökresultaten
  container.replaceChildren();

  if (sites.length === 0) {
    const empty = document.createElement("li");
    empty.className = "search__empty";
    empty.textContent = "Inga hållplatser att visa.";
    container.replaceChildren(empty);
    return;
  }

  let selectedButton: HTMLButtonElement | null = null;

  //För varje site - visa sitens/hållplatsens namn i html i en lista
  sites.forEach((site) => {
    const li = document.createElement("li");
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = site.name;
    li.append(button);
    container.append(li);
    button.setAttribute("aria-pressed", "false");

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
  //tar bort gamla sökresultaten
  container.replaceChildren();

  if (sites.length === 0) {
    const empty = document.createElement("li");
    empty.className = "search__empty";
    empty.textContent = "Inga hållplatser att visa.";
    container.replaceChildren(empty);
    return;
  }

  //För varje site - visa sitens namn i html i en lista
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

// ========================================
// ---------- Funktionernas ansvar ----------
// itemToElement() = Skapar ett HTML-element från ett objekt.
// renderList()    = Renderar hela listan i DOM.

// ---------- Begrepp & syntax ----------
// HTMLLIElement   = Typ för ett HTML-listelement (li).
// HTMLElement     = Typ för ett HTML-element.
// createElement() = Skapar ett nytt HTML-element.
// className       = Läser eller ändrar elementets CSS-klasser.
// setProperty()   = Ändrar en CSS-egenskap.
// textContent     = Läser eller ändrar text utan att tolka HTML.
// innerHTML       = Läser eller ändrar innehåll som HTML.
// append()        = Lägger till innehåll i ett element.
// replaceChildren() = Ersätter elementets befintliga innehåll.
// .map()          = Skapar en ny array med omvandlade värden.
// ...             = Spread operator, sprider ut värden.
// .length         = Antalet element i en array.
// ===             = Strikt jämförelse av värde och typ.
// index           = Position i en array, börjar på 0.
// String()        = Omvandlar ett värde till en sträng.
// return          = Avslutar funktionen, kan returnera ett värde.
// void            = Inget användbart returvärde.
// ========================================
