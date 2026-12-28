"use client";

/* The list a member is picked from. It floats over one side of the board, away
   from the slot being filled, so the board keeps its size and stays in view.
   On a phone it is a sheet from the bottom.

   People who can join come first, grouped by realm. Anyone who cannot join is
   kept apart under a closed heading at the bottom, with the reason. */

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRosterStore } from "@/lib/store";
import type { EnlightenSlot, Realm } from "@/lib/types";
import { awakenerMenu, MENU_REALMS } from "@/lib/awakener-menu";
import { enlightenText } from "@/lib/team-card";
import { REALM_COLOR } from "./realm";

export interface MenuAwakener {
  id: string;
  name: string;
  realm: string;
  /** The role shown under the name. */
  role?: string;
}

const REALM_NAME: Record<string, string> = {
  CHAOS: "Chaos",
  AEQUOR: "Aequor",
  CARO: "Caro",
  ULTRA: "Ultra",
};

function RealmSquare({ realm }: { realm: string }) {
  return (
    <span
      aria-hidden
      className="mr-1.5 inline-block h-[9px] w-[9px] flex-none rounded-[2px]"
      style={{ background: REALM_COLOR[realm as Realm] ?? "var(--text-dim)" }}
    />
  );
}

const tile =
  "flex min-w-0 flex-col overflow-hidden rounded-md border border-[var(--border)] bg-[var(--panel-2)] text-left";

function Portrait({ id, grey, chip }: { id: string; grey?: boolean; chip?: string }) {
  return (
    <span className="relative block aspect-[4/5] w-full bg-[#0f1317]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/assets/portraits/${id}.webp`}
        alt=""
        loading="lazy"
        className={`absolute inset-0 block h-full w-full object-cover object-[50%_6%] ${
          grey ? "grayscale" : ""
        }`}
      />
      {chip && (
        <span className="absolute bottom-1 left-1 rounded bg-[rgba(10,12,15,0.8)] px-[5px] py-px text-[12px] font-bold leading-[1.3] text-[var(--text)]">
          {chip}
        </span>
      )}
    </span>
  );
}

function Words({ name, sub }: { name: string; sub?: string }) {
  return (
    <span className="block px-1.5 pb-[7px] pt-[5px] [overflow-wrap:anywhere]">
      <b className="block text-[13px] font-semibold leading-[1.2] text-[var(--text)]">{name}</b>
      {sub && (
        <span className="mt-0.5 block text-[12.5px] leading-[1.2] text-[var(--text-muted)]">
          {sub}
        </span>
      )}
    </span>
  );
}

export default function AwakenerMenu({
  title,
  owned,
  slots,
  slotIndex,
  elsewhere,
  side,
  onPick,
  onClose,
}: {
  title: string;
  /** Everyone the player owns. */
  owned: MenuAwakener[];
  slots: (string | null)[];
  /** The slot being filled or replaced. */
  slotIndex: number;
  /** Ids on the other boards, where teams may not share a member. */
  elsewhere?: ReadonlySet<string>;
  /** Which side of the screen to float on, away from the slot. */
  side: "left" | "right";
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const roster = useRosterStore((s) => s.roster);
  const [q, setQ] = useState("");
  const [realm, setRealm] = useState<string | null>(null);
  const [showBlocked, setShowBlocked] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Escape closes, and focus goes back to whatever opened this.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    // On a phone, focusing the box would raise the keyboard over the list.
    if (window.matchMedia("(min-width: 640px)").matches) searchRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);

  const list = useMemo(() => {
    const realmById = new Map(owned.map((a) => [a.id, a.realm]));
    return awakenerMenu({
      owned,
      slots,
      slotIndex,
      realmOf: (id) => realmById.get(id),
      elsewhere,
      query: q,
      realm,
    });
  }, [owned, slots, slotIndex, elsewhere, q, realm]);

  const level = (id: string) => {
    const e = roster.awakeners[id];
    return enlightenText((e?.enlightenSlot as EnlightenSlot) ?? "E0", e?.enlightenCopies ?? 0);
  };

  const emptyText =
    list.canJoin > 0
      ? ""
      : list.cannotJoin > 0
        ? "No one here can join this team."
        : q.trim() || realm
          ? "No owned Awakener matches."
          : "Every owned Awakener is on the board.";

  const chip = (on: boolean) =>
    `h-[30px] flex-1 rounded-md border px-1 text-[13px] font-semibold transition-colors ${
      on
        ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg-2)]"
        : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]"
    }`;

  return createPortal(
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-[rgba(10,12,15,0.38)]" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Choose an Awakener"
        className={`absolute inset-x-0 bottom-0 top-[64px] flex flex-col overflow-hidden rounded-t-[10px] border border-[#3a444f] bg-[var(--panel)] text-[var(--text)] shadow-[0_18px_48px_rgba(0,0,0,0.55)] sm:inset-x-auto sm:bottom-[10px] sm:top-[10px] sm:w-[360px] sm:max-w-[calc(100%-20px)] sm:rounded-[10px] ${
          side === "left" ? "sm:left-[10px] md:left-[82px]" : "sm:right-[10px]"
        }`}
      >
        <div className="flex-none px-[17px] pb-2.5 pt-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-title min-w-0 flex-1 text-[16px] leading-[1.25]">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              className="h-[36px] flex-none rounded-md border border-[var(--border)] px-3 text-[14px] font-semibold text-[var(--text)] hover:bg-[var(--panel-2)] sm:h-[30px]"
            >
              Close
            </button>
          </div>
          <input
            ref={searchRef}
            type="search"
            aria-label="Search Awakeners"
            placeholder="Search by name"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="mt-2 h-[36px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-[14px] text-[var(--text)] placeholder-[var(--text-dim)] focus:border-[var(--text-muted)] focus:outline-none"
          />
          <div className="mt-2 flex gap-[5px]" role="group" aria-label="Realm">
            <button type="button" aria-pressed={!realm} onClick={() => setRealm(null)} className={chip(!realm)}>
              All
            </button>
            {MENU_REALMS.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={realm === r}
                onClick={() => setRealm(realm === r ? null : r)}
                className={chip(realm === r)}
              >
                {REALM_NAME[r]}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[17px] pb-4">
          {list.groups.map((g) => (
            <section key={g.realm}>
              <h3 className="mb-1.5 mt-2.5 flex items-center text-[13px] font-semibold">
                <RealmSquare realm={g.realm} />
                {REALM_NAME[g.realm] ?? g.realm}
                <span className="ml-1.5 font-normal text-[var(--text-muted)]">{g.people.length}</span>
              </h3>
              <div className="grid grid-cols-3 gap-1.5">
                {g.people.map((a) => {
                  const lv = level(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onPick(a.id)}
                      aria-label={["Add " + a.name, lv, a.role].filter(Boolean).join(", ")}
                      className={`${tile} transition-colors hover:border-[var(--text-muted)]`}
                    >
                      <Portrait id={a.id} chip={lv} />
                      <Words name={a.name} sub={a.role} />
                    </button>
                  );
                })}
              </div>
            </section>
          ))}

          {emptyText && <p className="mt-4 text-[14px] text-[var(--text-muted)]">{emptyText}</p>}

          {list.cannotJoin > 0 && (
            <>
              <button
                type="button"
                aria-expanded={showBlocked}
                onClick={() => setShowBlocked((v) => !v)}
                className="mt-4 flex min-h-[36px] w-full items-center gap-2 rounded-md border border-[var(--border)] px-2.5 text-left text-[14px] font-semibold text-[var(--text)] hover:bg-[var(--panel-2)]"
              >
                <span className="flex-1">{list.cannotJoin} can&rsquo;t join this team</span>
                <span className="text-[13px] font-normal text-[var(--text-muted)]">
                  {showBlocked ? "Hide" : "Show"}
                </span>
              </button>
              {showBlocked &&
                list.blocked.map((g) => (
                  <section key={g.reason}>
                    <p className="mb-1.5 mt-2.5 text-[13px] text-[var(--text-muted)]">
                      {g.reason} ({g.people.length})
                    </p>
                    <div className="grid grid-cols-3 gap-1.5 opacity-[0.45]">
                      {g.people.map((a) => (
                        <div key={a.id} className={tile}>
                          <Portrait id={a.id} grey />
                          <Words name={a.name} sub={REALM_NAME[a.realm] ?? a.realm} />
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
            </>
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
}
