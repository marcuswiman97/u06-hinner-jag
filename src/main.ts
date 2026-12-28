// ========================================
// MAIN.TS | Appens huvudsakliga logik
// ========================================

// Här kopplar jag samman appens olika moduler.
// Hanterar DOM-element, state, actions och event listeners.

// #1 Importera moduler
// Importerar funktioner från appens övriga moduler.
import { fetchJson, urlFor } from "./api";
import { parseList, parseSites } from "./parse";
import { renderList, renderSearchResults } from "./render";

// Importerar enbart typdefinitionen Departure.
import type { Departure, Site } from "./types";
import "./style.css";

// #2 Läs URL-parametrar
// Vilken data som laddas: ?source=sl (standard) | test | trasig | broken
// Vilken hållplats, när källan är sl: ?site=1002
// Hur långsamt nätet låtsas vara: ?latency=1500 (millisekunder, standard 800)
const params = new URLSearchParams(location.search);
const url = urlFor(params.get("source"), params.get("site") ?? "1002");
const latency = Number(params.get("latency") ?? 800);

// ---------- 1. el – alla delar av sidan som vi uppdaterar ----------

// #3 Hitta HTML-element
function find(selector: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`Hittar inte ${selector} i index.html`);
  return found;
}

// #4 Hitta och validera knappelement
function findButton(selector: string): HTMLButtonElement {
  const found = document.querySelector(selector);
  if (!(found instanceof HTMLButtonElement))
    throw new Error(`${selector} är inte en knapp`);
  return found;
}

// #5 Samla DOM-referenser
const el = {
  loadButton: findButton("#load-button"),
  loadLabel: find(".load-button__label"),
  status: find("#status"),
  list: find("#list"),
  search: find("#search"),
  searchResults: find("#search-results"),
  minutes: find("#minutes"),
  saveButton: findButton("#save-stop"),
};

// ---------- 2. state – allt appen vet just nu ----------

// #6 Definiera appens state
// state innehåller bara appens egna typer, aldrig unknown.
// Exemplet vet väldigt lite. Vilka lägen kan din app vara i, och vad vet den i varje läge?
const state: {
  departures: Departure[];
  sites: Site[];
  skipped: number;
  selectedSite: Site | null;
} = {
  departures: [],
  sites: [],
  skipped: 0,
  selectedSite: null,
};

// ---------- 3. Actions – de enda funktionerna som ändrar något ----------

// #7 Rendera appens innehåll
// Ritar det som finns i state just nu.
function render(): void {
  renderList(el.list, state.departures);

  const skipped =
    state.skipped > 0 ? ` ${state.skipped} gick inte att använda.` : "";
  el.status.textContent = `Visar ${state.departures.length} avgångar.${skipped}`;
}

// #8 Definiera knappens tillstånd
type ButtonState = "idle" | "loading" | "success" | "error";

// #9 Definiera knappens texter
const BUTTON_LABEL: Record<ButtonState, string> = {
  idle: "Ladda data",
  loading: "Laddar…",
  success: "Klart!",
  error: "Försök igen",
};

// #10 Hantera knappens tillstånd och timer
let resetTimer: number | undefined;

// TypeScript säger bara vilket läge knappen är i. style.css bestämmer hur läget ser ut.
function setButtonState(buttonState: ButtonState): void {
  el.loadButton.dataset.state = buttonState;
  el.loadLabel.textContent = BUTTON_LABEL[buttonState];
  el.loadButton.disabled = buttonState === "loading";

  // "Klart!" är ett ögonblick: tillbaka till vila efter 1,5 sekunder.
  window.clearTimeout(resetTimer);
  if (buttonState === "success") {
    resetTimer = window.setTimeout(() => setButtonState("idle"), 1500);
  }
}

async function loadSites(): Promise<void> {
  setButtonState("loading");

  try {
    const sitesData = await fetchJson("/data/sites.json", 0); //hämtar vilka rader som får följa med (id, name)
    const sites = parseSites(sitesData); //hämtar alla hållplatser i en array
    state.sites = sites;

    render();
    setButtonState("success");
  } catch (error) {
    // Det som kastas är också unknown.
    const message = error instanceof Error ? error.message : String(error);
    setButtonState("error");
    el.status.textContent = `Kunde inte ladda data (${message}).`;
  }
}

// #11 Hämta, validera och rendera data
// Hela vägen, i tre rader: hämta utifrån, gå över gränsen, spara i state.
async function load(): Promise<void> {
  setButtonState("loading");

  try {
    const data = await fetchJson(url, latency); // utifrån: unknown
    const parsed = parseList(data); // gränsen: unknown in, appens typer ut
    state.departures = parsed.items; // appen: härifrån litar vi på typerna
    state.skipped = parsed.skipped;

    render();
    setButtonState("success");
  } catch (error) {
    // Det som kastas är också unknown.
    const message = error instanceof Error ? error.message : String(error);
    setButtonState("error");
    el.status.textContent = `Kunde inte ladda data (${message}).`;
  }
}

// ---------- 4. Wiring – lyssna på vad användaren vill, anropa en action ----------

void loadSites();
el.search.addEventListener("input", (event) => {
  if (!(event.target instanceof HTMLInputElement)) return;

  const query = event.target.value.trim().toLowerCase();
  console.log(query);

  if (query.length < 2) {
    el.searchResults.replaceChildren();
    return;
  }

  const matches = state.sites
    .filter((site) => {
      return site.name.toLocaleLowerCase().includes(query);
    })
    .slice(0, 8);
  renderSearchResults(el.searchResults, matches, (site) => {
    state.selectedSite = site;
    el.saveButton.disabled = false;
  });
});

// #12 Lyssna på användarens klick
el.loadButton.addEventListener("click", () => void load());

el.saveButton.addEventListener("click", (event) => {
  event.preventDefault();

  if (!state.selectedSite) return;
  if (!(el.minutes instanceof HTMLSelectElement)) return;

  const minutes = Number(el.minutes.value);

  console.log("Vald hållplats:", state.selectedSite.name);
  console.log("Gångtid:", minutes);
});

// ========================================
// ---------- Funktionernas ansvar ----------
// find()           = Hittar ett HTML-element.
// findButton()     = Hittar och validerar ett knappelement.
// render()         = Uppdaterar gränssnittet utifrån state.
// setButtonState() = Ändrar knappens tillstånd.
// load()           = Hämtar, validerar och renderar data.

// ---------- Begrepp & syntax ----------
// el                = Referenser till HTML-element.
// DOM               = Webbsidans struktur.
// state             = Appens aktuella data och tillstånd.
// action            = Funktion som hanterar en förändring.
// wiring            = Kopplar händelser till funktioner.
// selector          = Anger vilket HTML-element jag söker.
// ??                = Reservvärde vid null eller undefined.
// instanceof        = Kontrollerar om något är en instans av en klass.
// HTMLElement       = Typ för ett HTML-element.
// HTMLButtonElement = Typ för ett HTML-knappelement.
// <T>               = Typparameter inom generics.
// Record<K, V>      = Utility type för nycklar och värden.
// Inline type       = Typ som definieras direkt där den används.
// |                 = Union type, flera möjliga typer.
// ? :               = Ternary operator, kortare if/else.
// dataset           = Läser och ändrar HTML-elementets data-attribut.
// textContent       = Läser eller ändrar elementets text.
// disabled          = Avgör om en knapp är inaktiverad.
// try/catch         = Hanterar fel.
// setTimeout        = Kör en funktion efter en väntetid.
// clearTimeout      = Avbryter en timer.
// addEventListener  = Lyssnar efter en händelse.
// callback          = Funktion som skickas till en annan funktion.
// void              = Funktionen returnerar inget användbart värde.
// Promise<void>     = Ett Promise utan användbart resultatvärde.
// async             = Funktionen returnerar alltid ett Promise.
// await             = Väntar utan att blockera resten av appen.
// undefined         = Ett värde saknas eller har inte tilldelats.
// URLSearchParams   = Läser och hanterar parametrar i en URL.
// .get()            = Hämtar en URL-parameters värde eller null.
// Number()          = Omvandlar ett värde till ett tal.
// querySelector()   = Hämtar första matchande elementet från DOM.
// () =>             = Arrow function utan parametrar.
// ${}               = Infogar ett uttryck i en template literal.
// ========================================
