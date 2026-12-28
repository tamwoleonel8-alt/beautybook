"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Bot, Send, X } from "lucide-react";

type Message = {
  role: "user" | "model";
  text: string;
};

export default function BeautyChat() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = message.trim();
    if (!text || loading) return;

    setMessage("");
    setLoading(true);
    setMessages((current) => [...current, { role: "user", text }]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: messages.slice(-8),
        }),
      });
      const data = await response.json() as { reply?: string; error?: string };
      setMessages((current) => [
        ...current,
        {
          role: "model",
          text: data.reply || data.error || "Le chatbot est momentanément indisponible.",
        },
      ]);
    } catch {
      setMessages((current) => [
        ...current,
        { role: "model", text: "Impossible de joindre le chatbot. Réessayez dans un instant." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-[70]">
      {open ? (
        <section className="flex h-[520px] w-[min(380px,calc(100vw-40px))] flex-col overflow-hidden rounded-3xl border border-black/10 bg-white shadow-2xl" aria-label="Assistant BeautyBook">
          <header className="flex items-center justify-between border-b border-black/8 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-full bg-[#b66f67] text-white"><Bot size={20} /></div>
              <div>
                <p className="font-display text-lg font-bold">Assistant BeautyBook</p>
                <p className="text-xs text-black/50">Aide à la recherche et aux réservations</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fermer le chat" className="rounded-full p-2 hover:bg-black/5"><X size={18} /></button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#faf9f6] p-4" aria-live="polite">
            {messages.length === 0 && (
              <div className="rounded-2xl bg-white p-4 text-sm leading-6 text-black/65">
                Bonjour ! Je peux vous aider à trouver un salon, comparer une prestation ou comprendre vos réservations.
              </div>
            )}
            {messages.map((item, index) => (
              <div key={`${item.role}-${index}`} className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 ${item.role === "user" ? "ml-auto bg-[#171717] text-white" : "bg-white text-black/75"}`}>
                {item.text}
              </div>
            ))}
            {loading && <div className="w-fit rounded-2xl bg-white px-4 py-3 text-sm text-black/50">Je réfléchis…</div>}
            <div ref={endRef} />
          </div>

          <form onSubmit={submit} className="flex gap-2 border-t border-black/8 p-3">
            <input
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={500}
              aria-label="Votre message"
              placeholder="Écrivez votre demande..."
              className="min-w-0 flex-1 rounded-full border border-black/10 px-4 py-3 text-sm outline-none focus:border-[#b66f67]"
            />
            <button type="submit" disabled={loading || !message.trim()} aria-label="Envoyer" className="grid size-11 place-items-center rounded-full bg-[#171717] text-white disabled:opacity-40"><Send size={18} /></button>
          </form>
        </section>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-3 rounded-full bg-[#171717] px-5 py-4 font-bold text-white shadow-xl transition hover:bg-[#b66f67]" aria-label="Ouvrir l'assistant BeautyBook">
          <Bot size={21} />
          <span className="hidden sm:inline">Besoin d’aide ?</span>
        </button>
      )}
    </div>
  );
}
