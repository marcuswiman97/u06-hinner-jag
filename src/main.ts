// MAIN.TS | Kopplar samman appens moduler och hanterar state och användarinteraktioner.

import { fetchJson, urlFor } from "./api";
import { parseList, parseSites, parseSavedSites } from "./parse";
import { renderList, renderSearchResults, renderSavedSites } from "./render";
import type { Departure, Site, SavedSites } from "./types";
import "./style.css";

// URL-parametrar för datakälla, hållplats och simulerad väntetid.
// ?source=sl | test | trasig | empty | broken
// ?site=1002
// ?latency=1500
const params = new URLSearchParams(location.search);
const latency = Number(params.get("latency") ?? 800);

// ---------- 1. DOM-referenser ----------

function find(selector: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`Hittar inte ${selector} i index.html`);
  return found;
}

function findButton(selector: string): HTMLButtonElement {
  const found = document.querySelector(selector);
  if (!(found instanceof HTMLButtonElement))
    throw new Error(`${selector} är inte en knapp`);
  return found;
}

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

// ---------- 2. State ----------

const PAGE_SIZE = 5;

// State innehåller bara appens egna typer, aldrig unknown.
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

// ---------- 3. Actions ----------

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

type ButtonState = "idle" | "loading" | "success" | "error";

const BUTTON_LABEL: Record<ButtonState, string> = {
  idle: "Ladda data",
  loading: "Laddar…",
  success: "Klart!",
  error: "Försök igen",
};

let resetTimer: number | undefined;

function setButtonState(buttonState: ButtonState): void {
  el.loadButton.dataset.state = buttonState;
  el.loadLabel.textContent = BUTTON_LABEL[buttonState];
  el.loadButton.disabled = buttonState === "loading";

  // Återställ knappen efter 1,5 sekunder vid lyckad hämtning.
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

// Validerar sparade hållplatser innan de läggs in i state.
function loadSavedSites(): void {
  try {
    const stored = localStorage.getItem("savedSites");
    if (stored === null) return;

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

// Läs sparade och sökbara hållplatser vid appstart.
loadSavedSites();
showSavedSites();
void loadSites();

async function loadSites(): Promise<void> {
  setButtonState("loading");

  try {
    const sitesData = await fetchJson("/data/sites.json", 0);
    const sites = parseSites(sitesData);
    state.sites = sites;

    render();
    setButtonState("success");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setButtonState("error");
    el.status.textContent = `Kunde inte ladda data (${message}).`;
  }
}

// Hämtar, validerar, filtrerar och renderar avgångar.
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
    const data = await fetchJson(url, latency);

    // Ignorera svaret om användaren har bytt hållplats under hämtningen.
    if (state.activeSiteId !== selectedId) return;

    const parsed = parseList(data);
    const now = Date.now();
    const thirtyMinutes = 30 * 60_000;

    state.departures = parsed.items
      .filter((departure) => {
        // Inställda avgångar visas även när avgångstiden saknas.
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

    const message = error instanceof Error ? error.message : String(error);
    setButtonState("error");
    el.status.textContent =
      message === "HTTP 429"
        ? "För många förfrågningar till SL. Vänta en stund och försök igen."
        : `Kunde inte ladda data (${message}).`;
  }
}

// ---------- 4. Event listeners ----------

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

  const minutes = Number(el.minutes.value);

  if (minutes <= 0 || !Number.isInteger(minutes)) return;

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
});
