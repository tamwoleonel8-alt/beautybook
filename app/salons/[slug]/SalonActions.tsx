"use client";

import { Heart, Share2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toggleFavorite } from "./actions";

export default function SalonActions({ slug, isFavorite }: { slug: string; isFavorite: boolean }) {
  const [favorite, setFavorite] = useState(isFavorite);
  const [shared, setShared] = useState(false);
  const [pending, startTransition] = useTransition();

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: document.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        window.setTimeout(() => setShared(false), 1800);
      }
    } catch {
      // The native share dialog may be dismissed without an application error.
    }
  }

  function toggle() {
    startTransition(async () => {
      const result = await toggleFavorite(slug);
      if (result?.favorite !== undefined) setFavorite(result.favorite);
    });
  }

  return (
    <div className="absolute inset-x-5 bottom-5 flex justify-end gap-2">
      <button type="button" onClick={share} className="rounded-full bg-white p-3 shadow" title="Partager le salon" aria-label="Partager le salon">
        <Share2 size={18} />
      </button>
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className={`rounded-full p-3 shadow ${favorite ? "bg-[#b66f67] text-white" : "bg-white"}`}
        title={favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
        aria-label={favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
      >
        <Heart size={18} fill={favorite ? "currentColor" : "none"} />
      </button>
      {shared && <span className="absolute bottom-14 right-0 rounded-full bg-[#171717] px-3 py-2 text-xs font-bold text-white">Lien copie</span>}
    </div>
  );
}
