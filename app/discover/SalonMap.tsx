"use client";

import dynamic from "next/dynamic";

export type SalonMapPoint = {
  slug: string;
  name: string;
  city: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  territory: string;
};

const InteractiveSalonMap = dynamic(() => import("./InteractiveSalonMap"), {
  ssr: false,
  loading: () => <div className="h-[620px] animate-pulse rounded-3xl bg-[#eeeae5]" aria-label="Chargement de la carte" />,
});

export default function SalonMap({
  salons,
  missingLocationCount,
}: {
  salons: SalonMapPoint[];
  missingLocationCount: number;
}) {
  return <InteractiveSalonMap salons={salons} missingLocationCount={missingLocationCount} />;
}
