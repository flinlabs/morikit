"use client";

/* The Keeper level, set from the header. On a wide screen the stepper sits in
   the header itself. On a phone a button shows the level and opens the same
   stepper in a small panel. */

import { useRef, useState } from "react";
import { useRosterStore } from "@/lib/store";
import {
  KEEPER_MAX,
  KEEPER_MIN,
  clampKeeperLevel,
  keeperHpMultiplier,
  keeperStep,
} from "@/lib/stats";
import Popover from "./Popover";

const step =
  "flex h-[30px] min-w-[30px] flex-none items-center justify-center rounded border border-[var(--border)] bg-[var(--bg-3)] px-1.5 text-[14px] font-semibold leading-none text-[var(--text)] transition hover:border-[var(--border-bright)] disabled:cursor-default disabled:opacity-35 disabled:hover:border-[var(--border)]";

function Stepper() {
  const level = useRosterStore((s) => s.roster.keeperLevel);
  const setLevel = useRosterStore((s) => s.setKeeperLevel);
  const atMin = level <= KEEPER_MIN;
  const atMax = level >= KEEPER_MAX;
  return (
    <span className="flex items-center gap-1">
      <button
        type="button"
        className={step}
        disabled={atMin}
        onClick={() => setLevel(keeperStep(level, -10))}
        aria-label="Keeper level down to the ten below"
      >
        −10
      </button>
      <button
        type="button"
        className={step}
        disabled={atMin}
        onClick={() => setLevel(keeperStep(level, -1))}
        aria-label="Lower Keeper level"
      >
        −
      </button>
      <label className="flex items-center gap-1 px-1">
        <span className="font-title text-[15px] font-bold text-[var(--text)]">Lv</span>
        <input
          type="number"
          inputMode="numeric"
          min={KEEPER_MIN}
          max={KEEPER_MAX}
          value={level}
          onChange={(e) => setLevel(clampKeeperLevel(Number(e.target.value) || KEEPER_MIN))}
          aria-label="Keeper level"
          className="font-title h-[30px] w-[46px] rounded border border-[var(--border)] bg-[var(--panel)] px-1 text-center text-[15px] font-bold text-[var(--text)] [appearance:textfield] focus:border-[var(--gold)] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
      </label>
      <button
        type="button"
        className={step}
        disabled={atMax}
        onClick={() => setLevel(keeperStep(level, 1))}
        aria-label="Raise Keeper level"
      >
        +
      </button>
      <button
        type="button"
        className={step}
        disabled={atMax}
        onClick={() => setLevel(keeperStep(level, 10))}
        aria-label="Keeper level up to the next ten"
      >
        +10
      </button>
    </span>
  );
}

export default function KeeperLevel({ className = "" }: { className?: string }) {
  const level = useRosterStore((s) => s.roster.keeperLevel);
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const hp = `Max HP ×${keeperHpMultiplier(level).toFixed(2)}`;
  const cap = `Caps character level at ${Math.min(level, 90)}, before the dupe cap.`;

  return (
    <div className={`flex-none items-center ${className}`}>
      {/* Wide screens: the stepper in the header. */}
      <div className="hidden items-center gap-2.5 md:flex" title={`${hp}. ${cap}`}>
        <span className="hidden whitespace-nowrap text-[13px] text-[var(--text-muted)] xl:inline">
          {hp}
        </span>
        <span className="text-[14px] text-[var(--text-muted)]">Keeper</span>
        <Stepper />
      </div>

      {/* Phones: a button that opens the stepper. */}
      <button
        ref={anchor}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-[40px] items-center whitespace-nowrap rounded-md border border-[var(--border)] bg-[var(--panel)] px-2.5 text-[14px] font-semibold text-[var(--text)] md:hidden"
      >
        Keeper Lv {level}
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={anchor}
        width={300}
        label="Keeper level"
      >
        <div className="mb-2 text-[14px] font-semibold text-[var(--text)]">Keeper level</div>
        <Stepper />
        <p className="mt-2.5 text-[13px] leading-[1.4] text-[var(--text-muted)]">{hp}</p>
        <p className="text-[13px] leading-[1.4] text-[var(--text-muted)]">{cap}</p>
      </Popover>
    </div>
  );
}
