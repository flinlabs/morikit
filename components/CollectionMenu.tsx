"use client";

/* The Collection menu in the header: back up the collection, bring one in from
   a file, or bring one in from SKeyDB. */

import { useRef, useState } from "react";
import Popover from "./Popover";

const item =
  "block w-full rounded-md px-2.5 py-2 text-left transition-colors hover:bg-[var(--panel-2)]";

export default function CollectionMenu({
  onExport,
  onImport,
  onSkeydb,
}: {
  onExport: () => void;
  onImport: () => void;
  onSkeydb: () => void;
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <>
      <button
        ref={anchor}
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
        className="flex h-[40px] flex-none items-center rounded-md border border-[var(--border)] bg-[var(--panel)] px-2.5 text-[14px] font-semibold text-[var(--text)] transition hover:border-[var(--border-bright)] md:h-[36px] md:px-3"
      >
        Collection
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={anchor}
        width={320}
        label="Collection"
      >
        <button type="button" className={item} onClick={run(onExport)}>
          <span className="block text-[15px] font-semibold text-[var(--text)]">
            Export inventory
          </span>
          <span className="block text-[13px] leading-[1.35] text-[var(--text-muted)]">
            Saves a file to back up your collection or move it to another device.
          </span>
        </button>
        <button type="button" className={item} onClick={run(onImport)}>
          <span className="block text-[15px] font-semibold text-[var(--text)]">
            Import inventory
          </span>
          <span className="block text-[13px] leading-[1.35] text-[var(--text-muted)]">
            Reads a file exported from this site. It replaces what is saved in this browser.
          </span>
        </button>
        <button type="button" className={item} onClick={run(onSkeydb)}>
          <span className="block text-[15px] font-semibold text-[var(--text)]">
            Import from SKeyDB
          </span>
          <span className="block text-[13px] leading-[1.35] text-[var(--text-muted)]">
            Reads a .json file. On SKeyDB, open your Collection and use Save to File, not the image
            export.
          </span>
        </button>
        <p className="mt-1.5 border-t border-[var(--border)] px-2.5 pt-2.5 text-[13px] leading-[1.4] text-[var(--text-muted)]">
          Your collection saves in this browser. The game has no way to share it, so it is entered
          here or brought in from{" "}
          <a
            href="https://skeydb.com/collection"
            target="_blank"
            rel="noreferrer"
            className="text-[#6fd6df] underline"
          >
            SKeyDB
          </a>
          .
        </p>
      </Popover>
    </>
  );
}
