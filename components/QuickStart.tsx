"use client";

/* First-visit quick start.

   Three features were going unnoticed: pinning, that the inventory has to be
   entered by hand, and the in-game lineup codes. A tooltip cannot fix that —
   a tooltip only fires once you hover the control, which requires already
   knowing the control matters. So this shows itself once, unprompted, and then
   stays reachable from the guide button in the header rather than disappearing
   forever.

   The dismissal flag lives in its own localStorage key rather than in the
   roster store, so exporting an inventory never carries UI state with it and
   importing someone else's file never re-triggers or suppresses the guide. */

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useEscape } from "@/lib/use-escape";

export const SEEN_KEY = "mtb.quickstart.seen.v1";

const STEPS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Add your collection",
    body: (
      <>
        The site can&apos;t read your game account, so mark what you own under{" "}
        <strong>Roster</strong>. If you track your collection on SKeyDB, open the{" "}
        <strong>Collection</strong> menu and use <strong>Import from SKeyDB</strong>. It saves
        in this browser. <strong>Export inventory</strong>, in the same menu, backs it up or
        moves it to another device.
      </>
    ),
  },
  {
    title: "Pin characters",
    body: (
      <>
        Characters you place in a slot yourself are <strong>pinned</strong> (pin badge in the
        corner). Generate keeps them and fills the other slots. Click the badge to unpin.
      </>
    ),
  },
  {
    title: "Import and export lineups",
    body: (
      <>
        <strong>Export to Morimens</strong> copies the team as a{" "}
        <span className="font-mono">@@…@@</span> code for the game&apos;s Lineup screen.{" "}
        <strong>Import code</strong> loads a code from the game or a friend, including wheels,
        covenants and posse.
      </>
    ),
  },
];

export default function QuickStart() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    try {
      if (!localStorage.getItem(SEEN_KEY)) setOpen(true);
    } catch {
      // Private browsing or storage disabled — skip the guide rather than
      // showing it on every render.
    }
  }, []);

  const close = () => {
    setOpen(false);
    setStep(0);
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* nothing to do */
    }
  };
  // Escape skips the guide, the same as the Skip button.
  useEscape(close, open);

  // The button stays in the header while the guide is open, so the header
  // does not shift.
  const trigger = (
    <button
      aria-expanded={open}
      onClick={() => {
        setStep(0);
        setOpen(true);
      }}
      aria-label="Quick start guide"
      className="inline-flex h-[40px] flex-none items-center gap-1.5 rounded-md pl-1.5 pr-2.5 text-[14px] text-[var(--text)] transition-colors hover:bg-[var(--panel-2)] md:h-[34px]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/guide.webp"
        alt=""
        width={30}
        height={30}
        className="h-[30px] w-[30px] flex-none"
      />
      <span className="lg:hidden">Guide</span>
      <span className="hidden lg:inline">Quick start guide</span>
    </button>
  );

  if (!open) return trigger;

  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  // The guide is drawn on the page itself, not inside the header it is opened
  // from, so it covers the header, the rail and the bottom bar alike.
  return (
    <>
      {trigger}
      {createPortal(
        <>
          <div
            className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm"
            onClick={close}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick start guide"
            className="fixed left-1/2 top-1/2 z-[61] w-[min(30rem,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--border-bright)] bg-[var(--panel)] p-5 shadow-2xl"
          >
            <div className="mb-1 flex items-center gap-2">
              <span className="font-title text-[11px] uppercase tracking-wider text-[var(--text-dim)]">
                {step + 1} of {STEPS.length}
              </span>
              <button
                onClick={close}
                className="ml-auto text-xs text-[var(--text-dim)] transition hover:text-[var(--text)]"
              >
                Skip
              </button>
            </div>

            <h2 className="font-title mb-2 text-base text-[var(--gold-bright)]">
              {current.title}
            </h2>
            <p className="mb-4 text-sm leading-relaxed text-[var(--text-muted)]">
              {current.body}
            </p>

            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                {STEPS.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 w-1.5 rounded-full ${
                      i === step ? "bg-[var(--gold)]" : "bg-[var(--border-bright)]"
                    }`}
                  />
                ))}
              </div>
              {step > 0 && (
                <button
                  onClick={() => setStep((s) => s - 1)}
                  className="ml-auto rounded-md border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text-muted)] transition hover:border-[var(--border-bright)]"
                >
                  Back
                </button>
              )}
              <button
                onClick={() => (last ? close() : setStep((s) => s + 1))}
                className={`rounded-md border border-[var(--gold)] bg-[var(--gold)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--gold-bright)] transition hover:bg-[var(--gold)]/20 ${
                  step > 0 ? "" : "ml-auto"
                }`}
              >
                {last ? "Got it" : "Next"}
              </button>
            </div>
          </div>
        </>,
        document.body,
      )}
    </>
  );
}
