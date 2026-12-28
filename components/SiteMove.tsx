"use client";

import { useEffect, useState } from "react";
import { useRosterStore } from "@/lib/store";
import { ROSTER_KEY, getRosterSummary } from "@/lib/roster";
import { SEEN_KEY } from "@/components/QuickStart";
import type { UserRoster } from "@/lib/types";
import {
  MAX_PACKED_LENGTH,
  MOVE_HANDLED_KEY,
  NEW_ORIGIN,
  decideMove,
  isNewHost,
  isOldHost,
  looksLikeRoster,
  moveStamp,
  moveUrl,
  packMove,
  packedFromHash,
  seenFromHash,
  unpackMove,
} from "@/lib/site-move";

/* ---------------------------------------------------------------------------
   The page side of the move to morikit.org. See lib/site-move.ts for why.

   At the old address: read what is saved, then open the new address with it.
   At the new address: take what came over and save it, once.
   Anywhere else (local runs, previews): do nothing.
--------------------------------------------------------------------------- */

type Notice =
  | { kind: "leaving" }
  | { kind: "stay" } // the old address could not hand the collection over
  | { kind: "arrived"; awakeners: number; wheels: number }
  | null;

const NEW_NAME = new URL(NEW_ORIGIN).hostname;

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private browsing or storage switched off
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* nothing to do */
  }
}

/** Saves the collection stored at this address as a file, like Export inventory. */
function downloadSavedCollection(): void {
  const raw = readStorage(ROSTER_KEY);
  if (!raw) return;
  const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `morimens-inventory-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

async function leaveOldAddress(setNotice: (n: Notice) => void) {
  const { pathname, search } = window.location;
  const raw = readStorage(ROSTER_KEY);
  let roster: UserRoster | null = null;
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (looksLikeRoster(parsed)) roster = parsed;
    } catch {
      roster = null;
    }
  }
  const seenGuide = !!readStorage(SEEN_KEY);
  // Nothing saved here: there is nothing to carry, so just go.
  if (!roster) {
    window.location.replace(moveUrl(pathname, search, undefined, seenGuide));
    return;
  }
  try {
    const packed = await packMove({ v: 1, roster });
    if (packed.length > MAX_PACKED_LENGTH) {
      setNotice({ kind: "stay" });
      return;
    }
    window.location.replace(moveUrl(pathname, search, packed, seenGuide));
  } catch {
    setNotice({ kind: "stay" });
  }
}

async function arriveAtNewAddress(packed: string, setNotice: (n: Notice) => void) {
  const payload = await unpackMove(packed);
  if (!payload) return;

  const decision = decideMove(payload, readStorage(ROSTER_KEY), readStorage(MOVE_HANDLED_KEY));
  if (decision === "ignore") return;

  const summary = getRosterSummary(payload.roster);
  if (decision === "ask") {
    const replace = window.confirm(
      `A collection saved at the old address came with you: ${summary.ownedAwakeners} Awakeners and ${summary.ownedWheels} wheels owned.\n\n` +
        "Replace the collection saved here with it?\n\n" +
        "Cancel keeps what is saved here."
    );
    // Cancel is not remembered, so the question comes back the next time the
    // old address is opened. Nothing is lost by pressing it.
    if (!replace) return;
  }

  useRosterStore.getState().importRoster(payload.roster);
  writeStorage(MOVE_HANDLED_KEY, moveStamp(payload.roster));
  setNotice({ kind: "arrived", awakeners: summary.ownedAwakeners, wheels: summary.ownedWheels });
}

export default function SiteMove() {
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    const { hostname, hash } = window.location;
    if (isOldHost(hostname) && !isNewHost(hostname)) {
      setNotice({ kind: "leaving" });
      void leaveOldAddress(setNotice);
      return;
    }
    const packed = packedFromHash(hash);
    const seenGuide = seenFromHash(hash);
    if (!packed && !seenGuide) return;
    // Written before anything else on the page reads it, so the quick guide
    // stays closed for a player who had already dismissed it.
    if (seenGuide) writeStorage(SEEN_KEY, "1");
    // Take the collection out of the address bar straight away, so a reload or
    // a copied link does not carry it again.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (packed) void arriveAtNewAddress(packed, setNotice);
  }, []);

  if (!notice) return null;

  if (notice.kind === "leaving") {
    return (
      <div
        role="status"
        className="fixed inset-0 z-[80] flex items-center justify-center bg-[var(--bg)] px-6 text-center text-sm text-[var(--text-muted)]"
      >
        Morikit has moved to {NEW_NAME}. Taking you there with your collection.
      </div>
    );
  }

  const box =
    "fixed bottom-[76px] left-1/2 z-[80] md:bottom-4 flex w-[min(40rem,94vw)] -translate-x-1/2 items-start gap-3 rounded-xl border border-[var(--border-bright)] bg-[var(--panel)] px-4 py-3 text-sm leading-relaxed text-[var(--text)] shadow-2xl";
  const button =
    "ml-auto shrink-0 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text-muted)] transition hover:border-[var(--border-bright)]";

  if (notice.kind === "stay") {
    return (
      <div role="status" className={box}>
        <p>
          Morikit has moved to{" "}
          <a href={NEW_ORIGIN} className="underline hover:text-[var(--gold-bright)]">
            {NEW_NAME}
          </a>
          . Your collection could not be carried over from this browser. Export it here, then
          use <strong>Import inventory</strong> at the new address.
        </p>
        <button className={button} onClick={downloadSavedCollection}>
          Export inventory
        </button>
        <button className={button.replace("ml-auto ", "")} onClick={() => setNotice(null)}>
          Close
        </button>
      </div>
    );
  }

  return (
    <div role="status" className={box}>
      <p>
        Your collection came with you from the old address: {notice.awakeners} Awakeners and{" "}
        {notice.wheels} wheels owned. Morikit now lives at {NEW_NAME}, so update your bookmark.
      </p>
      <button className={button} onClick={() => setNotice(null)}>
        Close
      </button>
    </div>
  );
}
