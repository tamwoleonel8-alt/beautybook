"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { divIcon } from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { frenchTerritories, type FrenchTerritoryId } from "@/lib/french-territories";
import type { SalonMapPoint } from "./SalonMap";

const salonMarker = divIcon({
  className: "beautybook-map-marker",
  html: '<span class="beautybook-map-marker__pin"></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function FitTerritory({ territory }: { territory: FrenchTerritoryId }) {
  const map = useMap();
  const bounds = frenchTerritories.find((item) => item.id === territory)?.bounds;

  useEffect(() => {
    if (bounds) map.fitBounds(bounds, { padding: [18, 18] });
  }, [bounds, map]);
  return null;
}

export default function InteractiveSalonMap({
  salons,
  missingLocationCount,
}: {
  salons: SalonMapPoint[];
  missingLocationCount: number;
}) {
  const [selectedTerritory, setSelectedTerritory] = useState<FrenchTerritoryId>("metropole");
  const territory = frenchTerritories.find((item) => item.id === selectedTerritory) ?? frenchTerritories[0];
  const visibleSalons = salons.filter((salon) => salon.territory === selectedTerritory);

  return (
    <section className="overflow-hidden rounded-3xl border border-black/5 bg-white shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-4 p-5 sm:p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b66f67]">Partout en France</p>
          <h2 className="mt-1 font-display text-3xl font-semibold">Carte des salons</h2>
          <p className="mt-1 text-xs text-black/50">Les repères indiquent le centre de chaque commune.</p>
        </div>
        <label className="block min-w-48 text-xs font-semibold text-black/55">
          Territoire
          <select
            value={selectedTerritory}
            onChange={(event) => {
              const nextTerritory = frenchTerritories.find((item) => item.id === event.target.value);
              if (nextTerritory) setSelectedTerritory(nextTerritory.id);
            }}
            className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm text-black outline-none focus:border-[#b66f67]"
          >
            {frenchTerritories.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="relative h-[520px] border-y border-black/5 sm:h-[620px]">
        <MapContainer
          key={selectedTerritory}
          center={territory.center}
          zoom={territory.zoom}
          minZoom={territory.zoom - 2}
          maxZoom={18}
          maxBounds={territory.bounds}
          maxBoundsViscosity={1}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <FitTerritory territory={selectedTerritory} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {visibleSalons.map((salon) => (
            <Marker key={salon.slug} position={[salon.latitude, salon.longitude]} icon={salonMarker}>
              <Popup>
                <div className="min-w-36">
                  <p className="font-semibold">{salon.name}</p>
                  <p className="mt-1 text-xs text-black/55">{salon.postalCode} {salon.city}</p>
                  <Link href={`/salons/${salon.slug}`} className="mt-2 inline-block text-xs font-bold text-[#9b554f]">Voir le salon →</Link>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
        <div className="pointer-events-none absolute left-4 top-4 z-[400] rounded-full border border-white/70 bg-white/95 px-3 py-2 text-xs font-semibold text-black shadow-sm backdrop-blur">
          {visibleSalons.length} salon{visibleSalons.length === 1 ? "" : "s"} · {territory.label}
        </div>
        {visibleSalons.length === 0 && (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 z-[400] mx-auto max-w-sm rounded-2xl bg-white/95 px-4 py-3 text-center text-sm text-black/60 shadow-lg backdrop-blur">
            Aucun salon référencé sur ce territoire pour le moment.
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs text-black/45 sm:px-6">
        <span>Carte © OpenStreetMap · salons situés en France</span>
        {missingLocationCount > 0 && <span>{missingLocationCount} salon{missingLocationCount === 1 ? "" : "s"} sans position cartographique</span>}
      </div>
    </section>
  );
}
