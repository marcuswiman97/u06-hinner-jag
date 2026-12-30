import type { WalkingResult } from "./types";

export function calculateWalkingResult(
  minutesUntilDeparture: number,
  walkingMinutes: number
): WalkingResult {
  const margin = minutesUntilDeparture - walkingMinutes;

  if (margin < 0) return "Missar";
  if (margin < 3) return "Spring";
  return "Hinner";
}

// Tester
console.assert(calculateWalkingResult(6, 7) === "Missar");
console.assert(calculateWalkingResult(7, 7) === "Spring");
console.assert(calculateWalkingResult(9, 7) === "Spring");
console.assert(calculateWalkingResult(10, 7) === "Hinner");
console.assert(calculateWalkingResult(6.99, 7) === "Missar");
console.assert(calculateWalkingResult(9.99, 7) === "Spring");
console.assert(calculateWalkingResult(-1, 7) === "Missar");