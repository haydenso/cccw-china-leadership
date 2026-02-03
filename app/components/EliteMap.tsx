"use client";

import { useEffect, useMemo, useRef } from "react";
import { DATASETS } from "@/app/lib/data";
import type { Person } from "@/app/lib/types";

type Props = {
  people: Person[];
  clusters: boolean;
  heat: boolean;
  onHover?: (p: Person | null) => void;
  onPin?: (p: Person) => void;
  fitSignal?: number;
};

export function EliteMap({ people, clusters, heat, onHover, onPin, fitSignal }: Props) {
  const mapRef = useRef<any>(null);
  const clusterRef = useRef<any>(null);
  const pointsRef = useRef<any>(null);
  const heatRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const hoverTooltipRef = useRef<any>(null);

  function escapeHtml(s: string) {
    return s
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function clusterTooltipHtml(childMarkers: any[]): string {
    const counts = new Map<string, number>();
    for (const m of childMarkers) {
      const pid = (m as any).__datasetId as string | undefined;
      if (!pid) continue;
      counts.set(pid, (counts.get(pid) || 0) + 1);
    }
    const total = childMarkers.length;

    const rows = DATASETS.map((d) => {
      const n = counts.get(d.id) || 0;
      const dot = `<span style=\"display:inline-block;width:10px;height:10px;border-radius:999px;background:${d.color};margin-right:8px;vertical-align:middle\"></span>`;
      return `<div style=\"margin-top:4px;font-size:12px;color:rgba(42,26,22,0.72)\">${dot}${escapeHtml(d.label)}: <b style=\"color:rgba(42,26,22,0.95)\">${n}</b></div>`;
    }).join("");

    return `
      <div class=\"elite-popup\">
        <div class=\"elite-popup__name\">Cluster: ${total}</div>
        <div class=\"elite-popup__meta\">Breakdown</div>
        ${rows}
      </div>
    `;
  }

  function markerPopupHtml(p: Person): string {
    const role = (p.position || p.currentPosition || "").trim();
    const birth = [p.birthplaceProvince, p.birthplaceCity].filter(Boolean).join(", ") || p.birthplace || "";
    return `
      <div class=\"elite-popup\">
        <div class=\"elite-popup__name\">${escapeHtml(p.name || "(Unknown)")}</div>
        <div class=\"elite-popup__meta\">${escapeHtml(p.datasetLabel)}</div>
        ${birth ? `<div class=\"elite-popup__row\"><span class=\"elite-popup__label\">Birthplace:</span> ${escapeHtml(birth)}</div>` : ""}
        ${p.birthDate ? `<div class=\"elite-popup__row\"><span class=\"elite-popup__label\">Birth:</span> ${escapeHtml(p.birthDate)}</div>` : ""}
        ${role ? `<div class=\"elite-popup__row\"><span class=\"elite-popup__label\">Role:</span> ${escapeHtml(role)}</div>` : ""}
      </div>
    `;
  }

  const bounds = useMemo(() => {
    if (!people.length) return null;
    const latLngs = people.map((p) => [p.coords.lat, p.coords.lng] as [number, number]);
    return latLngs;
  }, [people]);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      if (mapRef.current || !containerRef.current) return;

      const L = (await import("leaflet")).default;
      // Leaflet plugins expect a global `L`
      (globalThis as any).L = L;

      // Load plugins AFTER Leaflet is available globally
      await import("leaflet.markercluster");
      await import("leaflet.heat");
      if (cancelled) return;

      const chinaBounds = L.latLngBounds(L.latLng(0, 65), L.latLng(58, 145));

      const map = L.map(containerRef.current, {
        zoomControl: true,
        preferCanvas: true,
        minZoom: 3,
        maxZoom: 10,
        maxBounds: chinaBounds,
        maxBoundsViscosity: 0.92,
        worldCopyJump: false,
      }).setView([35.0, 103.0], 4);

      L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
        attribution: "©OpenStreetMap ©CARTO",
      }).addTo(map);

      const cluster = (L as any).markerClusterGroup({
        chunkedLoading: true,
        maxClusterRadius: 56,
      });

      // Cluster hover breakdown tooltip
      cluster.on("clustermouseover", (e: any) => {
        const childMarkers = e?.layer?.getAllChildMarkers?.() || [];
        const html = clusterTooltipHtml(childMarkers);

        if (hoverTooltipRef.current) {
          hoverTooltipRef.current.remove();
          hoverTooltipRef.current = null;
        }

        // Use a tooltip so it feels like a hover card.
        const tooltip = L.tooltip({
          direction: "top",
          opacity: 0.96,
          sticky: true,
          className: "",
        })
          .setLatLng(e?.latlng)
          .setContent(html);

        tooltip.addTo(map);
        hoverTooltipRef.current = tooltip;
      });

      cluster.on("clustermouseout", () => {
        if (hoverTooltipRef.current) {
          hoverTooltipRef.current.remove();
          hoverTooltipRef.current = null;
        }
      });

      const points = L.layerGroup();

      mapRef.current = map;
      clusterRef.current = cluster;
      pointsRef.current = points;

      cluster.addTo(map);
    }

    init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function draw() {
      const map = mapRef.current;
      if (!map) return;

      const L = (await import("leaflet")).default;
      (globalThis as any).L = L;

      // Ensure plugins are present even during hot reload
      await import("leaflet.markercluster");
      await import("leaflet.heat");
      if (cancelled) return;

      const cluster = clusterRef.current;
      const points = pointsRef.current;

      cluster.clearLayers();
      points.clearLayers();

      if (heatRef.current) {
        heatRef.current.remove();
        heatRef.current = null;
      }

      const markers = people.map((p) => {
        const m = L.circleMarker([p.coords.lat, p.coords.lng], {
          radius: 6,
          color: p.color,
          weight: 2,
          fillColor: p.color,
          fillOpacity: 0.75,
        });

        (m as any).__person = p;
        (m as any).__datasetId = p.datasetId;

        m.bindPopup(markerPopupHtml(p), {
          closeButton: true,
          autoPan: true,
          autoPanPadding: [18, 18],
          maxWidth: 360,
        });

        m.on("mouseover", () => onHover?.(p));
        m.on("mouseout", () => onHover?.(null));
        m.on("click", () => {
          onPin?.(p);
          // Also show a card next to the dot.
          (m as any).openPopup?.();
        });

        return m;
      });

      if (clusters) {
        cluster.addLayers(markers);
        if (!map.hasLayer(cluster)) map.addLayer(cluster);
        if (map.hasLayer(points)) map.removeLayer(points);
      } else {
        for (const m of markers) points.addLayer(m);
        if (!map.hasLayer(points)) map.addLayer(points);
        if (map.hasLayer(cluster)) map.removeLayer(cluster);
      }

      if (heat) {
        const heatPoints = people.map((p) => [p.coords.lat, p.coords.lng, 0.6]);
        heatRef.current = (L as any).heatLayer(heatPoints, {
          radius: 22,
          blur: 18,
          maxZoom: 7,
          gradient: { 0.2: "#e24c3b", 0.55: "#c62828", 0.82: "#7a1e22", 1.0: "#2a1a16" },
        }).addTo(map);
      }
    }

    draw();
    return () => {
      cancelled = true;
    };
  }, [people, clusters, heat, onHover, onPin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !bounds || bounds.length === 0) return;

    // when parent increments fitSignal, fit bounds
    if (fitSignal == null) return;

    // Leaflet bounds calc
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    (async () => {
      const L = (await import("leaflet")).default;
      const b = L.latLngBounds(bounds);
      map.fitBounds(b.pad(0.18));
    })();
  }, [fitSignal, bounds]);

  return <div ref={containerRef} className="h-full w-full" />;
}
