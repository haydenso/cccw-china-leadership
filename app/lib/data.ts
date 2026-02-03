import type { DatasetId, Person } from "@/app/lib/types";

type DatasetDef = {
  id: DatasetId;
  label: string;
  path: string;
  kind: "members" | "leaders";
  color: string;
};

export const DATASETS: DatasetDef[] = [
  {
    id: "cc",
    label: "Central Committee (full)",
    path: "/data/central-committee-enriched.json",
    kind: "members",
    color: "#b5121b",
  },
  {
    id: "alt",
    label: "Central Committee (alternate)",
    path: "/data/alternate-members-enriched.json",
    kind: "members",
    color: "#e24c3b",
  },
  {
    id: "sc",
    label: "State Council",
    path: "/data/state-council-enriched.json",
    kind: "members",
    color: "#7a1e22",
  },
  {
    id: "pc",
    label: "Provincial chiefs",
    path: "/data/provincial-chiefs-enriched.json",
    kind: "leaders",
    color: "#c07a2a",
  },
];

function safeText(v: unknown): string {
  return (v ?? "").toString().trim();
}

function parseBirthYear(birthDate: unknown): number | null {
  if (typeof birthDate !== "string") return null;
  const m = birthDate.match(/(19\d{2}|20\d{2})/);
  return m ? Number(m[1]) : null;
}

function toDecade(year: number | null): number | null {
  if (year == null || !Number.isFinite(year)) return null;
  return Math.floor(year / 10) * 10;
}

function normalizeCoords(latLng: unknown): { lat: number; lng: number } | null {
  if (!Array.isArray(latLng) || latLng.length !== 2) return null;
  const [lat, lng] = latLng;
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function buildPerson(raw: any, dataset: DatasetDef): Person | null {
  const coords = normalizeCoords(raw?.birthplaceCoordinates);
  if (!coords) return null;

  const birthYear = parseBirthYear(raw?.birthDate);
  const birthDecade = toDecade(birthYear);

  return {
    id: `${dataset.id}:${safeText(raw?.name)}:${safeText(raw?.birthDate)}`,
    datasetId: dataset.id,
    datasetLabel: dataset.label,
    color: dataset.color,

    name: safeText(raw?.name),
    birthDate: safeText(raw?.birthDate),
    birthYear,
    birthDecade,
    birthplace: safeText(raw?.birthplace),
    birthplaceProvince: safeText(raw?.birthplaceProvince),
    birthplaceCity: safeText(raw?.birthplaceCity),
    coords,

    position: safeText(raw?.position),
    currentPosition: safeText(raw?.currentPosition),
    previousPosition: safeText(raw?.previousPosition),
    provinceOfOffice: safeText(raw?.province),
    centralCommitteeMembership: safeText(raw?.centralCommitteeMembership),
    tenureSince: safeText(raw?.tenureSince),
    gender: safeText(raw?.gender),
    ethnicity: safeText(raw?.ethnicity),
    link: safeText(raw?.link),
  };
}

export async function loadPeople(): Promise<Person[]> {
  const all: Person[] = [];

  for (const dataset of DATASETS) {
    const resp = await fetch(dataset.path);
    if (!resp.ok) throw new Error(`Failed to load ${dataset.path}: ${resp.status}`);
    const json = await resp.json();
    const arr = dataset.kind === "leaders" ? json?.leaders : json?.members;
    if (!Array.isArray(arr)) continue;
    for (const raw of arr) {
      const p = buildPerson(raw, dataset);
      if (p) all.push(p);
    }
  }

  return all;
}

export function uniqueSorted(values: Array<string | null | undefined>): string[] {
  return Array.from(new Set(values.filter((v): v is string => !!v && v.trim().length > 0))).sort(
    (a, b) => a.localeCompare(b)
  );
}

export function uniqueSortedNumbers(values: Array<number | null | undefined>): number[] {
  return Array.from(new Set(values.filter((v): v is number => typeof v === "number" && Number.isFinite(v)))).sort(
    (a, b) => a - b
  );
}
