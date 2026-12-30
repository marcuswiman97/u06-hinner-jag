// TYPES.TS | Appens egna typer.

// Hållplatsens id används för API-anrop och name för sökträffar.
export type Site = Readonly<{
  id: number;
  name: string;
}>;

// Återanvänder Site och lägger till användarens gångtid.
export type SavedSites = Site & {
  walkingMinutes: number;
};

// Appens interna representation av en avgång från SL.
export type Departure = {
  line: string;
  destination: string;
  display: string;
  expected: number | null; // Avgångstid i millisekunder.
  status: DepartureStatus;
};

// Återanvändbart resultat från validering av listor.
export type ParsedList<T> = {
  items: T[];
  skipped: number;
};

// Marginal = tid kvar till avgång minus gångtid.
// Missar: marginal < 0 min
// Spring: 0 min ≤ marginal < 3 min
// Hinner: marginal ≥ 3 min
export type WalkingResult = "Hinner" | "Spring" | "Missar";

// SL:s scheduled, expected och state omvandlas till appens egna statusar.
export type DepartureStatus =
  | { kind: "onTime" }
  | { kind: "delayed"; minutes: number }
  | { kind: "cancelled" };
