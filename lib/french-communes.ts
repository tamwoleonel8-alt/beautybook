type FrenchCommuneCoordinates = {
  latitude: number;
  longitude: number;
};

type FrenchCommuneLookup =
  | ({ status: "found" } & FrenchCommuneCoordinates)
  | { status: "not-found" }
  | { status: "unavailable" };

function getRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? value as Record<string, unknown> : null;
}

function normalizeName(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("fr-FR");
}

export async function getFrenchCommuneCoordinates(city: string, postalCode: string): Promise<FrenchCommuneLookup> {
  const url = new URL("https://api-adresse.data.gouv.fr/search/");
  url.searchParams.set("q", `${city} ${postalCode}`);
  url.searchParams.set("type", "municipality");
  url.searchParams.set("limit", "10");

  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(7000), cache: "no-store" });
  } catch {
    return { status: "unavailable" };
  }
  if (!response.ok) return { status: "unavailable" };

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { status: "unavailable" };
  }

  const features = getRecord(payload)?.features;
  if (!Array.isArray(features)) return { status: "unavailable" };

  for (const feature of features) {
    const record = getRecord(feature);
    const properties = getRecord(record?.properties);
    const geometry = getRecord(record?.geometry);
    const coordinates = geometry?.coordinates;
    if (
      typeof properties?.city !== "string" ||
      typeof properties.postcode !== "string" ||
      normalizeName(properties.city) !== normalizeName(city) ||
      properties.postcode !== postalCode ||
      !Array.isArray(coordinates) ||
      typeof coordinates[0] !== "number" ||
      typeof coordinates[1] !== "number" ||
      !Number.isFinite(coordinates[0]) ||
      !Number.isFinite(coordinates[1])
    ) continue;

    return {
      status: "found",
      longitude: coordinates[0],
      latitude: coordinates[1],
    };
  }

  return { status: "not-found" };
}
