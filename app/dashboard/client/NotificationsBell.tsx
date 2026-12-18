"use client";

import { Bell, X } from "lucide-react";
import { useState } from "react";
import { markNotificationRead } from "./actions";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
};

export default function NotificationsBell({ notifications }: { notifications: NotificationItem[] }) {
  const [open, setOpen] = useState(false);
  const unreadCount = notifications.filter((notification) => !notification.read).length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={`Notifications${unreadCount ? ` : ${unreadCount} non lue${unreadCount > 1 ? "s" : ""}` : ""}`}
        aria-expanded={open}
        className="relative rounded-full p-2 text-[#171717] transition hover:bg-black/5"
      >
        <Bell size={21} />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#b66f67] px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <section aria-label="Notifications" className="absolute right-0 top-12 z-50 w-[min(90vw,380px)] rounded-2xl border border-black/10 bg-white p-4 text-[#171717] shadow-xl">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold">Notifications</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fermer les notifications" className="rounded-full p-2 hover:bg-black/5">
              <X size={18} />
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-black/15 py-8 text-center text-sm text-black/50">Aucune notification pour le moment.</p>
          ) : (
            <div className="mt-3 max-h-[60vh] space-y-2 overflow-y-auto">
              {notifications.map((notification) => (
                <article key={notification.id} className={`rounded-xl border p-3 ${notification.read ? "border-black/8" : "border-[#d9a6a0] bg-[#fffaf8]"}`}>
                  <p className="font-semibold">{notification.title}</p>
                  <p className="mt-1 text-sm leading-5 text-black/60">{notification.message}</p>
                  <p className="mt-2 text-xs text-black/40">
                    {new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" }).format(new Date(notification.createdAt))}
                  </p>
                  {!notification.read && (
                    <form action={markNotificationRead} className="mt-2">
                      <input type="hidden" name="notificationId" value={notification.id} />
                      <button type="submit" className="text-xs font-bold text-[#9b554f]">Marquer comme lue</button>
                    </form>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
