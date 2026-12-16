export type FrenchTerritoryId =
  | "metropole"
  | "guadeloupe"
  | "martinique"
  | "guyane"
  | "la-reunion"
  | "mayotte"
  | "saint-pierre-et-miquelon"
  | "saint-barthelemy"
  | "saint-martin"
  | "wallis-et-futuna"
  | "polynesie-francaise"
  | "nouvelle-caledonie";

type LatLng = [number, number];

export type FrenchTerritory = {
  id: FrenchTerritoryId;
  label: string;
  center: LatLng;
  bounds: [LatLng, LatLng];
  zoom: number;
};

export const frenchTerritories: FrenchTerritory[] = [
  { id: "metropole", label: "France métropolitaine", center: [46.6, 2.4], bounds: [[41.0, -5.5], [51.5, 10.0]], zoom: 6 },
  { id: "guadeloupe", label: "Guadeloupe", center: [16.2, -61.55], bounds: [[15.7, -61.9], [16.6, -61.0]], zoom: 10 },
  { id: "martinique", label: "Martinique", center: [14.65, -61.0], bounds: [[14.3, -61.3], [15.1, -60.8]], zoom: 10 },
  { id: "guyane", label: "Guyane", center: [4.1, -53.1], bounds: [[2.0, -54.7], [6.0, -51.5]], zoom: 7 },
  { id: "la-reunion", label: "La Réunion", center: [-21.12, 55.53], bounds: [[-21.5, 55.2], [-20.8, 55.9]], zoom: 9 },
  { id: "mayotte", label: "Mayotte", center: [-12.83, 45.15], bounds: [[-13.1, 44.9], [-12.6, 45.6]], zoom: 10 },
  { id: "saint-pierre-et-miquelon", label: "Saint-Pierre-et-Miquelon", center: [46.78, -56.18], bounds: [[46.7, -56.4], [47.2, -56.0]], zoom: 10 },
  { id: "saint-barthelemy", label: "Saint-Barthélemy", center: [17.9, -62.83], bounds: [[17.85, -63.1], [18.0, -62.75]], zoom: 12 },
  { id: "saint-martin", label: "Saint-Martin", center: [18.07, -63.05], bounds: [[17.95, -63.15], [18.15, -62.95]], zoom: 11 },
  { id: "wallis-et-futuna", label: "Wallis-et-Futuna", center: [-13.3, -176.2], bounds: [[-14.5, -178.3], [-13.1, -176.0]], zoom: 8 },
  { id: "polynesie-francaise", label: "Polynésie française", center: [-17.65, -149.4], bounds: [[-23.0, -154.0], [-7.0, -134.0]], zoom: 6 },
  { id: "nouvelle-caledonie", label: "Nouvelle-Calédonie", center: [-21.3, 165.5], bounds: [[-23.0, 163.0], [-19.0, 168.0]], zoom: 7 },
];

export function getFrenchTerritory(postalCode: string): FrenchTerritoryId | null {
  if (!/^\d{5}$/.test(postalCode)) return null;

  if (postalCode.startsWith("971")) {
    if (postalCode === "97133") return "saint-barthelemy";
    if (postalCode === "97150") return "saint-martin";
    return "guadeloupe";
  }

  const department = postalCode.slice(0, 3);
  if (department === "972") return "martinique";
  if (department === "973") return "guyane";
  if (department === "974") return "la-reunion";
  if (department === "976") return "mayotte";
  if (department === "975") return "saint-pierre-et-miquelon";
  if (department === "986") return "wallis-et-futuna";
  if (department === "987") return "polynesie-francaise";
  if (department === "988") return "nouvelle-caledonie";
  if (department.startsWith("97") || department.startsWith("98")) return null;

  const departmentNumber = Number(postalCode.slice(0, 2));
  return departmentNumber >= 1 && departmentNumber <= 95 ? "metropole" : null;
}
