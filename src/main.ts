// ========================================
// MAIN.TS | Appens huvudsakliga logik
// ========================================

// Här kopplar jag samman appens olika moduler.
// Hanterar DOM-element, state, actions och event listeners.

// #1 Importera moduler
// Importerar funktioner från appens övriga moduler.
import { fetchJson, urlFor } from "./api";
import { parseList, parseSites, parseSavedSites } from "./parse";
import { renderList, renderSearchResults, renderSavedSites } from "./render";

// Importerar enbart typdefinitionen Departure.
import type { Departure, Site, SavedSites } from "./types";
import "./style.css";

// #2 Läs URL-parametrar
// Vilken data som laddas: ?source=sl (standard) | test | trasig | broken
// Vilken hållplats, när källan är sl: ?site=1002
// Hur långsamt nätet låtsas vara: ?latency=1500 (millisekunder, standard 800)
const params = new URLSearchParams(location.search);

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
  savedStatus: find("#saved-status"),
  stopError: find("#stop-error"),
  status: find("#status"),
  list: find("#list"),
  prevPage: findButton("#prev-page"),
  nextPage: findButton("#next-page"),
  pageInfo: find("#page-info"),
  search: find("#search"),
  searchResults: find("#search-results"),
  savedStops: find("#saved-stops"),
  stopForm: find("#stop-form"),
  minutes: find("#minutes"),
  saveButton: findButton("#save-stop"),
  departuresHeading: find("#departures-heading"),
};

// ---------- 2. state – allt appen vet just nu ----------

// #6 Definiera appens state
// state innehåller bara appens egna typer, aldrig unknown.
// Exemplet vet väldigt lite. Vilka lägen kan din app vara i, och vad vet den i varje läge?
const PAGE_SIZE = 5;

const state: {
  departures: Departure[];
  sites: Site[];
  skipped: number;
  selectedSite: Site | null;
  activeSiteId: number | null;
  SavedSites: SavedSites[];
  currentPage: number;
} = {
  departures: [],
  sites: [],
  skipped: 0,
  selectedSite: null,
  activeSiteId: null,
  SavedSites: [],
  currentPage: 0,
};

// ---------- 3. Actions – de enda funktionerna som ändrar något ----------

// #7 Rendera appens innehåll
// Ritar det som finns i state just nu.
function render(): void {
  const activeSite = state.SavedSites.find(
    (site) => site.id === state.activeSiteId
  );

  const start = state.currentPage * PAGE_SIZE;
  const end = start + PAGE_SIZE;

  const visibleDepartures = state.departures.slice(start, end);

  renderList(el.list, visibleDepartures, activeSite?.walkingMinutes ?? null);

  const totalPages = Math.ceil(state.departures.length / PAGE_SIZE);

  el.pageInfo.textContent = `Sida ${state.currentPage + 1} av ${Math.max(
    1,
    totalPages
  )}`;

  el.prevPage.disabled = state.currentPage === 0;
  el.nextPage.disabled = state.currentPage >= totalPages - 1;

  const skipped =
    state.skipped > 0 ? ` ${state.skipped} gick inte att använda.` : "";

  el.status.textContent =
    state.departures.length === 0
      ? "Inga avgångar hittades inom de närmaste 30 minuterna."
      : `Visar ${state.departures.length} avgångar.${skipped}`;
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

function showSavedSites(): void {
  const activeSite = state.SavedSites.find(
    (site) => site.id === state.activeSiteId
  );

  el.departuresHeading.textContent = activeSite
    ? `Avgångar från ${activeSite.name}`
    : "Avgångar";
  renderSavedSites(
    el.savedStops,
    state.SavedSites,
    state.activeSiteId,
    (site) => {
      state.activeSiteId = site.id;
      showSavedSites();
      void load();
    },
    (id) => {
      const updatedSites = state.SavedSites.filter((site) => site.id !== id);

      try {
        localStorage.setItem("savedSites", JSON.stringify(updatedSites));

        state.SavedSites = updatedSites;

        if (state.activeSiteId === id) {
          state.activeSiteId = null;
          state.departures = [];
          state.skipped = 0;
          state.currentPage = 0;
          render();
          setButtonState("idle");
        }

        el.savedStatus.textContent = "";
        showSavedSites();
      } catch {
        el.savedStatus.textContent = "Kunde inte ta bort hållplatsen.";
      }
    }
  );
}

// När appen startar läser jag in användarens sparade hållplatser.
// void betyder att den som anropar loadSavedSites() inte får något
// värde tillbaka. Målet är att funktionen själv ska fylla state.SavedSites.
function loadSavedSites(): void {
  // "savedSites" är samma nyckel som jag använde i setItem() när jag sparade listan.
  // getItem() returnerar JSON-texten som finns under nyckeln.
  // Om nyckeln saknas får jag null. Jag sparar resultatet i stored.

  try {
    const stored = localStorage.getItem("savedSites");
    if (stored === null) return;
    //parse = tolka
    const data: unknown = JSON.parse(stored);

    const parsed = parseSavedSites(data);
    state.SavedSites = parsed.items;

    if (parsed.skipped > 0) {
      el.savedStatus.textContent = `${parsed.skipped} av dina sparade hållplatser kunde inte läsas.`;
    }
  } catch {
    el.savedStatus.textContent = "Kunde inte läsa dina sparade hållplatser.";
  }
}

// Vid appstart läser jag först det som finns sparat i webbläsaren.
loadSavedSites();

showSavedSites();

// Sedan börjar jag hämta alla hållplatser som användaren kan söka bland.
// void visar att jag låter hämtningen fortsätta utan att vänta på resultatet här.
void loadSites();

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
  el.status.textContent = "Hämtar avgångar…";

  state.departures = [];
  state.skipped = 0;
  state.currentPage = 0;
  el.list.replaceChildren();
  el.pageInfo.textContent = "";
  el.prevPage.disabled = true;
  el.nextPage.disabled = true;

  const selectedId = state.activeSiteId;

  try {
    const siteId = selectedId ?? params.get("site") ?? "1002";
    const url = urlFor(params.get("source"), String(siteId));
    const data = await fetchJson(url, latency); // utifrån: unknown

    // Har användaren bytt hållplats medan vi väntade?
    if (state.activeSiteId !== selectedId) return;

    const parsed = parseList(data); // gränsen: unknown in, appens typer ut
    const now = Date.now();
    const thirtyMinutes = 30 * 60_000;

    state.departures = parsed.items
      .filter((departure) => {
        if (departure.status.kind === "cancelled") return true;
        if (departure.expected === null) return false;

        const timeUntilDeparture = departure.expected - now;

        return timeUntilDeparture >= 0 && timeUntilDeparture <= thirtyMinutes;
      })
      .sort((a, b) => (a.expected ?? 0) - (b.expected ?? 0));
    state.skipped = parsed.skipped;
    state.currentPage = 0;

    render();
    setButtonState("success");
  } catch (error) {
    if (state.activeSiteId !== selectedId) return;
    // Det som kastas är också unknown.
    const message = error instanceof Error ? error.message : String(error);
    setButtonState("error");
    el.status.textContent =
      message === "HTTP 429"
        ? "För många förfrågningar till SL. Vänta en stund och försök igen."
        : `Kunde inte ladda data (${message}).`;
  }
}

// ---------- 4. Wiring – lyssna på vad användaren vill, anropa en action ----------
el.search.addEventListener("input", (event) => {
  if (!(event.target instanceof HTMLInputElement)) return;

  const query = event.target.value.trim().toLowerCase();
  state.selectedSite = null;
  el.saveButton.disabled = true;

  if (query.length < 2) {
    el.searchResults.replaceChildren();
    return;
  }

  const matches = state.sites
    .filter((site) => {
      return site.name.toLocaleLowerCase().includes(query);
    })
    .slice(0, 3);
  renderSearchResults(el.searchResults, matches, (site) => {
    state.selectedSite = site;
    el.saveButton.disabled = false;
  });
});

// #12 Lyssna på användarens klick
el.loadButton.addEventListener("click", () => void load());

el.prevPage.addEventListener("click", () => {
  if (state.currentPage > 0) {
    state.currentPage--;
    render();
  }
});

el.nextPage.addEventListener("click", () => {
  const totalPages = Math.ceil(state.departures.length / PAGE_SIZE);

  if (state.currentPage < totalPages - 1) {
    state.currentPage++;
    render();
  }
});

el.stopForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!state.selectedSite) return;
  if (!(el.minutes instanceof HTMLSelectElement)) return;

  // Minutväljaren ger mig text, så jag använder Number() för att
  // omvandla till ett tal som jag kan räkna med.
  const minutes = Number(el.minutes.value);

  if (minutes <= 0 || !Number.isInteger(minutes)) return;

  // Jag skapar ett nytt objekt för den sparade hållplatsen.
  // ...state.selectedSite kopierar hållplatsens id och namn.
  // walkingMinutes får gångtiden som jag precis har validerat.
  const savedSite: SavedSites = {
    ...state.selectedSite,
    walkingMinutes: minutes,
  };

  const alreadySaved = state.SavedSites.some(
    (site) => site.id === savedSite.id
  );
  if (alreadySaved) {
    el.stopError.textContent = `${savedSite.name} är redan sparad.`;
    return;
  }

  try {
    localStorage.setItem(
      "savedSites",
      JSON.stringify([...state.SavedSites, savedSite])
    );

    state.SavedSites.push(savedSite);
    el.stopError.textContent = "";
    showSavedSites();
  } catch {
    el.stopError.textContent = "Kunde inte spara hållplatsen.";
  }

  console.log(state.SavedSites);
  console.log(savedSite);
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
