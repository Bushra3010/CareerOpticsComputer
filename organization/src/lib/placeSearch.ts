/**
 * Find a place by typing part of its name: a town, a block or a district.
 *
 * The address forms ask for state, then district, then city, each in its own
 * dropdown. Most people know their town, not which list it is in, so one box
 * searches all three lists at once and a pick fills every field it can.
 */
import { DISTRICTS_BY_STATE, INDIAN_STATES } from "@/data/indianStates";
import { PLACES_BY_DISTRICT } from "@/data/indianCities";
import { BIHAR_BLOCKS } from "@/data/biharBlocks";

export interface PlaceMatch {
  kind: "city" | "block" | "district";
  /** The name shown first: the town, the block or the district. */
  name: string;
  state: string;
  district: string;
  /** Filled for a town; empty for a block or a district. */
  city: string;
  block: string;
}

const lower = (s: string) => s.trim().toLowerCase();

/** The state a district belongs to; the first found when two share a name. */
function stateOf(district: string, prefer?: string): string {
  if (prefer && (DISTRICTS_BY_STATE[prefer] || []).some((d) => lower(d) === lower(district))) return prefer;
  return INDIAN_STATES.find((s) => (DISTRICTS_BY_STATE[s] || []).some((d) => lower(d) === lower(district))) ?? "";
}

let index: PlaceMatch[] | null = null;

/** Every district, mapped town and Bihar block, built once on first search. */
function placeIndex(): PlaceMatch[] {
  if (index) return index;
  const out: PlaceMatch[] = [];
  for (const state of INDIAN_STATES) {
    for (const district of DISTRICTS_BY_STATE[state] || []) {
      out.push({ kind: "district", name: district, state, district, city: "", block: "" });
    }
  }
  for (const [district, places] of Object.entries(PLACES_BY_DISTRICT)) {
    const state = stateOf(district);
    if (!state) continue;
    for (const city of places.cities) out.push({ kind: "city", name: city, state, district, city, block: "" });
  }
  for (const [district, blocks] of Object.entries(BIHAR_BLOCKS)) {
    const state = stateOf(district, "Bihar") || "Bihar";
    for (const block of blocks) out.push({ kind: "block", name: block, state, district, city: "", block });
  }
  index = out;
  return out;
}

const RANK: Record<PlaceMatch["kind"], number> = { city: 0, district: 1, block: 2 };

/**
 * Places whose name matches what was typed: names that start with it first,
 * then names that contain it; towns before districts before blocks.
 */
export function searchPlaces(query: string, limit = 12): PlaceMatch[] {
  const q = lower(query);
  if (q.length < 2) return [];
  const seen = new Set<string>();
  return placeIndex()
    .map((place) => {
      const name = lower(place.name);
      const at = name.indexOf(q);
      return { place, score: at === 0 ? 0 : at > 0 ? 1 : -1 };
    })
    .filter((m) => m.score >= 0)
    .sort(
      (a, b) =>
        a.score - b.score ||
        RANK[a.place.kind] - RANK[b.place.kind] ||
        a.place.name.localeCompare(b.place.name),
    )
    .map((m) => m.place)
    .filter((p) => {
      const key = `${p.kind}|${p.name}|${p.district}|${p.state}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
}

/** How a match reads in the list: "Arrah — Bhojpur, Bihar". */
export function placeLabel(place: PlaceMatch): string {
  if (place.kind === "district") return `${place.name} district — ${place.state}`;
  return `${place.name} — ${place.district}, ${place.state}`;
}
