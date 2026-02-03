"use client";

import { useEffect, useMemo, useState } from "react";
import { DATASETS, loadPeople, uniqueSorted, uniqueSortedNumbers } from "@/app/lib/data";
import type { DatasetId, Filters, Person } from "@/app/lib/types";
import { EliteMap } from "@/app/components/EliteMap";

function toGeoJSON(people: Person[]) {
  return {
    type: "FeatureCollection",
    features: people.map((p) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [p.coords.lng, p.coords.lat],
      },
      properties: {
        id: p.id,
        name: p.name,
        dataset: p.datasetLabel,
        birthDate: p.birthDate,
        birthYear: p.birthYear,
        birthDecade: p.birthDecade,
        birthplace: p.birthplace,
        birthplaceProvince: p.birthplaceProvince,
        birthplaceCity: p.birthplaceCity,
        position: p.position,
        currentPosition: p.currentPosition,
        previousPosition: p.previousPosition,
        provinceOfOffice: p.provinceOfOffice,
        centralCommitteeMembership: p.centralCommitteeMembership,
        tenureSince: p.tenureSince,
        gender: p.gender,
        ethnicity: p.ethnicity,
        link: p.link,
      },
    })),
  };
}

function downloadJSON(filename: string, obj: unknown) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/geo+json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function formatDecade(d: number) {
  return `${d}s`;
}

export function EliteDashboard() {
  const [people, setPeople] = useState<Person[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [hovered, setHovered] = useState<Person | null>(null);
  const [pinned, setPinned] = useState<Person | null>(null);
  const [fitSignal, setFitSignal] = useState(0);

  const [filters, setFilters] = useState<Filters>({
    categories: new Set<DatasetId>(["cc", "alt", "sc", "pc"]),
    nameQuery: "",
    provinceQuery: "",
    provincesSelected: new Set<string>(),
    decadeMin: null,
    decadeMax: null,
    clusters: true,
    heat: false,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const all = await loadPeople();
        if (cancelled) return;
        setPeople(all);
        setLoaded(true);
      } catch (e: any) {
        if (cancelled) return;
        setError(e?.message || String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const allProvinces = useMemo(() => uniqueSorted(people.map((p) => p.birthplaceProvince)), [people]);
  const decades = useMemo(() => uniqueSortedNumbers(people.map((p) => p.birthDecade)), [people]);

  const visibleProvinceList = useMemo(() => {
    const q = filters.provinceQuery.trim().toLowerCase();
    if (!q) return allProvinces;
    return allProvinces.filter((p) => p.toLowerCase().includes(q));
  }, [filters.provinceQuery, allProvinces]);

  const filtered = useMemo(() => {
    const nameQ = filters.nameQuery.trim().toLowerCase();
    const provSet = filters.provincesSelected;
    const hasProvFilter = provSet.size > 0;

    return people.filter((p) => {
      if (!filters.categories.has(p.datasetId)) return false;
      if (nameQ && !p.name.toLowerCase().includes(nameQ)) return false;
      if (hasProvFilter) {
        if (!p.birthplaceProvince || !provSet.has(p.birthplaceProvince)) return false;
      }
      if (filters.decadeMin != null && p.birthDecade != null && p.birthDecade < filters.decadeMin) return false;
      if (filters.decadeMax != null && p.birthDecade != null && p.birthDecade > filters.decadeMax) return false;
      return true;
    });
  }, [people, filters]);

  const topProvinces = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of filtered) {
      const prov = p.birthplaceProvince || "(Unknown)";
      counts.set(prov, (counts.get(prov) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [filtered]);

  const maxTop = topProvinces.length ? topProvinces[0][1] : 1;

  function toggleCategory(id: DatasetId) {
    setPinned(null);
    setFilters((prev) => {
      const next = new Set(prev.categories);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { ...prev, categories: next };
    });
  }

  function toggleProvince(prov: string) {
    setPinned(null);
    setFilters((prev) => {
      const next = new Set(prev.provincesSelected);
      if (next.has(prov)) next.delete(prov);
      else next.add(prov);
      return { ...prev, provincesSelected: next };
    });
  }

  function reset() {
    setPinned(null);
    setHovered(null);
    setFilters({
      categories: new Set<DatasetId>(["cc", "alt", "sc", "pc"]),
      nameQuery: "",
      provinceQuery: "",
      provincesSelected: new Set<string>(),
      decadeMin: null,
      decadeMax: null,
      clusters: true,
      heat: false,
    });
    setFitSignal((n) => n + 1);
  }

  const detail = pinned || hovered;

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-4 p-4 lg:grid-cols-[390px_1fr]">
        <aside className="rounded-2xl border border-[var(--border)] bg-[var(--paper)] shadow-[var(--shadow)]">
          <div className="border-b border-[var(--border)] px-5 py-4">
            <div className="text-xs tracking-[0.22em] text-[color:var(--muted)]">CHINA ELITE STUDIES</div>
            <h1 className="mt-1 text-2xl font-semibold text-[color:var(--ink)]">Birthplace Atlas</h1>
            <div className="mt-1 text-sm text-[color:var(--muted)]">
              Map + filters + export (red/beige theme)
            </div>
          </div>

          <div className="space-y-5 p-5">
            <section>
              <div className="mb-2 text-xs font-semibold tracking-[0.18em] text-[color:var(--muted)]">DATASETS</div>
              <div className="grid grid-cols-1 gap-2">
                {DATASETS.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => toggleCategory(d.id)}
                    className={cx(
                      "flex items-center justify-between rounded-xl border px-3 py-2 text-left transition",
                      filters.categories.has(d.id)
                        ? "border-[color:var(--red)] bg-white"
                        : "border-[var(--border)] bg-transparent opacity-80 hover:bg-white"
                    )}
                    type="button"
                  >
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                      <span className="text-sm">{d.label}</span>
                    </div>
                    <span className="text-xs text-[color:var(--muted)]">{filters.categories.has(d.id) ? "On" : "Off"}</span>
                  </button>
                ))}
              </div>
            </section>

            <section>
              <div className="mb-2 text-xs font-semibold tracking-[0.18em] text-[color:var(--muted)]">FILTERS</div>

              <label className="block">
                <div className="mb-1 text-xs text-[color:var(--muted)]">Name</div>
                <input
                  value={filters.nameQuery}
                  onChange={(e) => setFilters((p) => ({ ...p, nameQuery: e.target.value }))}
                  placeholder="Search (e.g., Ding Xuexiang)"
                  className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:border-[color:var(--red)]"
                />
              </label>

              <div className="mt-3">
                <div className="mb-1 text-xs text-[color:var(--muted)]">Birthplace province</div>
                <input
                  value={filters.provinceQuery}
                  onChange={(e) => setFilters((p) => ({ ...p, provinceQuery: e.target.value }))}
                  placeholder="Type to filter provinces"
                  className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:border-[color:var(--red)]"
                />

                <div className="mt-2 max-h-48 overflow-auto rounded-xl border border-[var(--border)] bg-white p-2">
                  {visibleProvinceList.slice(0, 200).map((prov) => {
                    const selected = filters.provincesSelected.has(prov);
                    return (
                      <button
                        key={prov}
                        type="button"
                        onClick={() => toggleProvince(prov)}
                        className={cx(
                          "mb-1 flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm",
                          selected ? "bg-[rgba(198,40,40,0.10)]" : "hover:bg-[rgba(42,26,22,0.06)]"
                        )}
                      >
                        <span className="truncate">{prov}</span>
                        <span
                          className={cx(
                            "ml-2 inline-flex h-5 w-5 items-center justify-center rounded-md border text-xs",
                            selected
                              ? "border-[color:var(--red)] bg-[color:var(--red)] text-white"
                              : "border-[var(--border)] text-[color:var(--muted)]"
                          )}
                        >
                          {selected ? "✓" : ""}
                        </span>
                      </button>
                    );
                  })}
                  {!visibleProvinceList.length && (
                    <div className="p-2 text-sm text-[color:var(--muted)]">No matches</div>
                  )}
                </div>

                {filters.provincesSelected.size > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {Array.from(filters.provincesSelected).slice(0, 10).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => toggleProvince(p)}
                        className="rounded-full border border-[var(--border)] bg-white px-3 py-1 text-xs hover:border-[color:var(--red)]"
                      >
                        {p} ×
                      </button>
                    ))}
                    {filters.provincesSelected.size > 10 && (
                      <span className="text-xs text-[color:var(--muted)]">+{filters.provincesSelected.size - 10} more</span>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <label className="block">
                  <div className="mb-1 text-xs text-[color:var(--muted)]">Birth decade (min)</div>
                  <select
                    value={filters.decadeMin ?? ""}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, decadeMin: e.target.value ? Number(e.target.value) : null }))
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:border-[color:var(--red)]"
                  >
                    <option value="">Any</option>
                    {decades.map((d) => (
                      <option key={d} value={d}>
                        {formatDecade(d)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <div className="mb-1 text-xs text-[color:var(--muted)]">Birth decade (max)</div>
                  <select
                    value={filters.decadeMax ?? ""}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, decadeMax: e.target.value ? Number(e.target.value) : null }))
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:border-[color:var(--red)]"
                  >
                    <option value="">Any</option>
                    {decades.map((d) => (
                      <option key={d} value={d}>
                        {formatDecade(d)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, clusters: !p.clusters }))}
                  className={cx(
                    "rounded-xl border px-3 py-2 text-sm",
                    filters.clusters ? "border-[color:var(--red)] bg-white" : "border-[var(--border)] bg-transparent hover:bg-white"
                  )}
                >
                  Clusters: {filters.clusters ? "On" : "Off"}
                </button>
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, heat: !p.heat }))}
                  className={cx(
                    "rounded-xl border px-3 py-2 text-sm",
                    filters.heat ? "border-[color:var(--red)] bg-white" : "border-[var(--border)] bg-transparent hover:bg-white"
                  )}
                >
                  Heat: {filters.heat ? "On" : "Off"}
                </button>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setFitSignal((n) => n + 1)}
                  className="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm hover:border-[color:var(--red)]"
                >
                  Fit
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm hover:border-[color:var(--red)]"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => downloadJSON("cccw-china-leadership.filtered.geojson", toGeoJSON(filtered))}
                  className="rounded-xl border border-[color:var(--red)] bg-[color:var(--red)] px-3 py-2 text-sm text-white hover:opacity-95"
                >
                  Export
                </button>
              </div>
            </section>

            <section>
              <div className="mb-2 text-xs font-semibold tracking-[0.18em] text-[color:var(--muted)]">STATS</div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-[var(--border)] bg-white px-3 py-2">
                  <div className="text-xs text-[color:var(--muted)]">Filtered</div>
                  <div className="text-xl font-semibold">{filtered.length}</div>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-white px-3 py-2">
                  <div className="text-xs text-[color:var(--muted)]">Loaded</div>
                  <div className="text-xl font-semibold">{people.length}</div>
                </div>
              </div>

              <div className="mt-3 rounded-xl border border-[var(--border)] bg-white p-3">
                <div className="text-xs font-semibold tracking-[0.18em] text-[color:var(--muted)]">TOP BIRTH PROVINCES</div>
                <div className="mt-2 space-y-2">
                  {topProvinces.map(([prov, value]) => (
                    <div key={prov}>
                      <div className="flex items-baseline justify-between">
                        <div className="truncate text-sm">{prov}</div>
                        <div className="text-xs text-[color:var(--muted)]">{value}</div>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-[rgba(42,26,22,0.07)]">
                        <div
                          className="h-2 rounded-full bg-[linear-gradient(90deg,var(--red2),var(--red))]"
                          style={{ width: `${Math.round((value / maxTop) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                  {!topProvinces.length && <div className="text-sm text-[color:var(--muted)]">No data</div>}
                </div>
              </div>
            </section>

            {/* Detail panel moved below map for better UX */}
          </div>
        </aside>

        <main className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--paper)] shadow-[var(--shadow)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3">
            <div className="text-sm text-[color:var(--muted)]">
              {filtered.length.toLocaleString()} points · {filters.heat ? "Heat" : "Points"}{" "}
              {filters.clusters ? "(clustered)" : ""}
            </div>
            <div className="text-xs tracking-[0.2em] text-[color:var(--muted)]">UPDATED {new Date().getFullYear()}</div>
          </div>

          <div className="grid grid-rows-[minmax(520px,1fr)_auto]">
            <div className="h-[62vh] min-h-[520px]">
              <EliteMap
                people={filtered}
                clusters={filters.clusters}
                heat={filters.heat}
                fitSignal={fitSignal}
                onHover={(p) => {
                  if (pinned) return;
                  setHovered(p);
                }}
                onPin={(p) => {
                  setPinned(p);
                  setHovered(null);
                }}
              />
            </div>

            <div className="border-t border-[var(--border)] bg-white p-4">
              <div className="mb-2 text-xs font-semibold tracking-[0.18em] text-[color:var(--muted)]">DETAIL</div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--paper)] p-4 text-sm">
                {!loaded && !error && <div className="text-[color:var(--muted)]">Loading datasets…</div>}
                {error && <div className="text-[color:var(--red)]">Failed: {error}</div>}
                {loaded && !detail && (
                  <div className="text-[color:var(--muted)]">Hover a point, click to pin. Cluster-hover shows dataset breakdown.</div>
                )}
                {detail && (
                  <div>
                    <div className="text-lg font-semibold">{detail.name}</div>
                    <div className="text-xs tracking-wide text-[color:var(--muted)]">{detail.datasetLabel}</div>

                    {detail.birthplace && (
                      <div className="mt-2">
                        <span className="font-semibold">Birthplace:</span> {detail.birthplace}
                      </div>
                    )}
                    {detail.birthDate && (
                      <div>
                        <span className="font-semibold">Birth:</span> {detail.birthDate}
                        {detail.birthDecade != null ? ` (${detail.birthDecade}s)` : ""}
                      </div>
                    )}

                    {(detail.position || detail.currentPosition) && (
                      <div className="mt-2">
                        <span className="font-semibold">Role:</span> {detail.position || detail.currentPosition}
                      </div>
                    )}

                    {detail.provinceOfOffice && (
                      <div>
                        <span className="font-semibold">Office province:</span> {detail.provinceOfOffice}
                      </div>
                    )}

                    {detail.centralCommitteeMembership && (
                      <div>
                        <span className="font-semibold">CC membership:</span> {detail.centralCommitteeMembership}
                      </div>
                    )}

                    {detail.link && (
                      <div className="mt-3">
                        <a
                          className="underline decoration-[color:var(--red)] underline-offset-4 hover:opacity-80"
                          href={detail.link}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Source link
                        </a>
                      </div>
                    )}

                    {pinned && <div className="mt-3 text-xs text-[color:var(--muted)]">Pinned. Press Reset to clear.</div>}
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
