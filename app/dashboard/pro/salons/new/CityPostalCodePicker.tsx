"use client";

import { useEffect, useState } from "react";

type CommuneSuggestion = {
  city: string;
  postalCode: string;
  context: string;
};

type SearchState = {
  term: string;
  suggestions: CommuneSuggestion[];
  loading?: boolean;
  error?: string;
};

function getRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? value as Record<string, unknown> : null;
}

function parseSuggestions(value: unknown): CommuneSuggestion[] {
  const response = getRecord(value);
  if (!response || !Array.isArray(response.features)) {
    throw new Error("Invalid commune search response");
  }

  return response.features.flatMap((feature) => {
    const properties = getRecord(getRecord(feature)?.properties);
    const city = properties?.city;
    const postalCode = properties?.postcode;
    const context = properties?.context;
    if (
      typeof city !== "string" ||
      typeof postalCode !== "string" ||
      !/^\d{5}$/.test(postalCode) ||
      typeof context !== "string"
    ) return [];

    return [{ city, postalCode, context }];
  });
}

export default function CityPostalCodePicker() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<CommuneSuggestion | null>(null);
  const [searchState, setSearchState] = useState<SearchState>({ term: "", suggestions: [] });
  const searchTerm = query.trim();

  useEffect(() => {
    if (selected || searchTerm.length < 2) return;

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setSearchState({ term: searchTerm, suggestions: [], loading: true });

      try {
        const url = new URL("https://api-adresse.data.gouv.fr/search/");
        url.searchParams.set("q", searchTerm);
        url.searchParams.set("type", "municipality");
        url.searchParams.set("limit", "10");
        url.searchParams.set("countrycodes", "fr");

        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`Commune search failed with status ${response.status}`);
        const suggestions = parseSuggestions(await response.json());
        setSearchState({ term: searchTerm, suggestions });
      } catch {
        if (!controller.signal.aborted) {
          setSearchState({
            term: searchTerm,
            suggestions: [],
            error: "La recherche des communes est indisponible. Réessayez dans un instant.",
          });
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [searchTerm, selected]);

  const suggestions = searchState.term === searchTerm ? searchState.suggestions : [];
  const loading = searchState.term === searchTerm && searchState.loading;
  const error = searchState.term === searchTerm ? searchState.error : undefined;
  const showResults = !selected && searchTerm.length >= 2;

  function choose(suggestion: CommuneSuggestion) {
    setSelected(suggestion);
    setQuery(`${suggestion.city} — ${suggestion.postalCode}`);
  }

  return (
    <div className="space-y-2">
      <label htmlFor="commune-search" className="block text-sm font-semibold">Ville et code postal</label>
      <div className="relative">
        <input
          id="commune-search"
          type="search"
          value={query}
          onChange={(event) => {
            setSelected(null);
            setQuery(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !selected && suggestions.length > 0) {
              event.preventDefault();
              choose(suggestions[0]);
            }
          }}
          placeholder="Rechercher une ville ou un code postal"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showResults && (Boolean(loading) || suggestions.length > 0 || Boolean(error))}
          aria-controls="commune-suggestions"
          required
          className="w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]"
        />
        <input type="hidden" name="city" value={selected?.city ?? ""} />
        <input type="hidden" name="postalCode" value={selected?.postalCode ?? ""} />

        {showResults && (
          <div
            id="commune-suggestions"
            role="listbox"
            className="absolute z-20 mt-2 max-h-72 w-full overflow-y-auto rounded-xl border border-black/10 bg-white p-2 shadow-xl"
          >
            {loading && <p role="status" className="px-3 py-2 text-sm text-black/55">Recherche en cours…</p>}
            {!loading && error && <p role="alert" className="px-3 py-2 text-sm text-red-700">{error}</p>}
            {!loading && !error && suggestions.length === 0 && (
              <p className="px-3 py-2 text-sm text-black/55">Aucune commune trouvée.</p>
            )}
            {suggestions.map((suggestion, index) => (
              <button
                key={`${suggestion.city}-${suggestion.postalCode}-${index}`}
                type="button"
                role="option"
                aria-selected="false"
                onClick={() => choose(suggestion)}
                className="block w-full rounded-lg px-3 py-2 text-left hover:bg-[#f4f3ef] focus:bg-[#f4f3ef] focus:outline-none"
              >
                <span className="block text-sm font-semibold">{suggestion.city} — {suggestion.postalCode}</span>
                <span className="block text-xs text-black/50">{suggestion.context}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="text-xs font-normal text-black/50">Choisissez une commune française dans les suggestions pour renseigner son code postal.</p>
    </div>
  );
}
