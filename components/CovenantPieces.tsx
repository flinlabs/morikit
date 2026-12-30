"use client";

/* The six pieces of the set an Awakener wears. Each position is a card that
   shows the piece at a glance: main attribute and level, sub attributes, and
   whether it is bound, and the next thing it needs. Picking a card opens its
   form right under that row. Under the cards, the pieces are added up by stat. */

import { Fragment, useState } from "react";
import { useRosterStore } from "@/lib/store";
import type { CovenantPiece } from "@/lib/types";
import {
  SUB_OPTIONS,
  enteredText,
  loadoutCards,
  type CovenantGoalView,
  type LineVerdict,
  type PieceAdvice,
  type PieceCard,
  type SetTotals,
} from "@/lib/covenant-view";
import {
  COVENANT_BINDING_LEVEL,
  MAX_MAIN_LEVEL,
  MAX_SUB_LEVEL,
  MAX_SUB_LINES,
  type WornLoadout,
} from "@/lib/roster";

type Slot = CovenantPiece["slot"];

const label = "text-[13px] font-semibold text-[var(--text-muted)]";

/* How a sub attribute reads beside its verdict. */
const LINE_TONE: Record<LineVerdict, string> = {
  keep: "text-[var(--text)]",
  low: "text-[var(--text-muted)]",
  optional: "text-[var(--text-muted)]",
  reroll: "text-[var(--warn)]",
};
const choice =
  "min-h-[38px] rounded-md border px-3 text-left text-[14px] font-semibold leading-[1.2] transition-colors";

/* A number with a button on each side. */
function Stepper({
  name,
  value,
  text,
  min,
  max,
  onChange,
}: {
  name: string;
  value: number;
  text: string;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const btn =
    "h-[36px] w-[36px] flex-none rounded-md border border-[var(--border)] bg-[var(--bg-3)] text-[17px] leading-none text-[var(--text)] hover:border-[var(--border-bright)] disabled:opacity-35";
  return (
    <div className="flex flex-none items-center gap-1.5">
      <button
        type="button"
        aria-label={`Lower ${name}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        className={btn}
      >
        −
      </button>
      <span
        aria-label={`${name} ${text}`}
        className="w-[42px] text-center text-[15px] font-semibold tabular-nums text-[var(--text)]"
      >
        {text}
      </span>
      <button
        type="button"
        aria-label={`Raise ${name}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className={btn}
      >
        +
      </button>
    </div>
  );
}

export default function CovenantPieces({
  awakenerId,
  awakenerName,
  loadout,
  setName,
  goal,
  advice,
  totals,
  keeperLevel,
}: {
  /** The Awakener who wears the set. Left out for a set nobody wears. */
  awakenerId?: string;
  awakenerName?: string;
  /** The six positions and the set that fills each, across one set or two. */
  loadout: WornLoadout;
  setName: (covenantId: string) => string;
  goal?: CovenantGoalView;
  /** What each position needs. Left out when there is no goal to judge by. */
  advice?: PieceAdvice[];
  /** The pieces added up by stat. Left out when there is no goal to sort by. */
  totals?: SetTotals;
  keeperLevel: number;
}) {
  const setPiece = useRosterStore((s) => s.setCovenantPiece);
  const removePiece = useRosterStore((s) => s.removeCovenantPiece);
  const setBound = useRosterStore((s) => s.setPieceBound);
  const setPieceSet = useRosterStore((s) => s.setPieceSet);
  const [open, setOpen] = useState<Slot | null>(null);

  const cards = loadoutCards(loadout, goal, setName);
  // With two sets on, each position says which one it is from and can be moved.
  const worn = loadout.second ? [loadout.main, loadout.second] : [];
  const canBind = keeperLevel >= COVENANT_BINDING_LEVEL;

  // Writes one position back, keeping whatever the change does not touch.
  const save = (card: PieceCard, patch: Partial<CovenantPiece>) =>
    setPiece(card.covenantId, card.copyId, {
      slot: card.slot,
      mainStatKey: card.mainKey,
      level: card.level,
      substats: card.subs.map((s) => ({ statKey: s.statKey, level: s.level })),
      bound: loadout.slots.find((s) => s.slot === card.slot)?.piece?.bound,
      ...patch,
    });

  const setSub = (card: PieceCard, line: number, statKey: string) => {
    const subs = card.subs.map((s) => ({ statKey: s.statKey, level: s.level }));
    if (!statKey) subs.splice(line, 1);
    else if (line < subs.length) subs[line] = { ...subs[line], statKey };
    else subs.push({ statKey, level: 1 });
    save(card, { substats: subs });
  };

  return (
    <section aria-label="Pieces">
      <h3 className="font-title mt-7 text-[16px] font-bold leading-tight text-[var(--text)]">
        Pieces
        <span className="ml-2.5 font-sans text-[14px] font-normal text-[var(--text-muted)]">
          {enteredText(cards)}
        </span>
      </h3>
      <ul className="mt-2 grid grid-flow-row-dense grid-cols-2 gap-2 lg:grid-cols-3">
        {cards.map((c) => {
          const tips = advice?.find((a) => a.slot === c.slot);
          return (
            <Fragment key={c.slot}>
              <li>
                <button
                  type="button"
                  aria-expanded={open === c.slot}
                  aria-label={
                    c.empty
                      ? `Piece ${c.roman}, empty. Add it`
                      : `Piece ${c.roman}, ${c.main} ${c.levelText}. Edit it`
                  }
                  onClick={() => setOpen(open === c.slot ? null : c.slot)}
                  className={`flex h-full min-h-[132px] w-full flex-col rounded-md border px-3 py-2.5 text-left transition-colors ${
                    open === c.slot
                      ? "border-[var(--text)] bg-[var(--panel)]"
                      : c.empty
                        ? "border-dashed border-[var(--border-bright)] hover:bg-[var(--panel)]"
                        : "border-[var(--border)] bg-[var(--panel)] hover:border-[var(--border-bright)]"
                  }`}
                >
                  <span className="flex w-full items-baseline justify-between gap-2">
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="font-title text-[15px] font-bold text-[var(--text-muted)]">
                        {c.roman}
                      </span>
                      {worn.length > 0 && (
                        <span className="truncate text-[12px] text-[var(--text-muted)]">
                          {c.setName}
                        </span>
                      )}
                    </span>
                    {c.bound && (
                      <span className="text-[13px] font-semibold text-[var(--gold-bright)]">
                        Bound
                      </span>
                    )}
                  </span>
                  {c.empty ? (
                    <>
                      <span className="mt-0.5 text-[15px] font-semibold text-[var(--text-dim)]">
                        Empty
                      </span>
                      {c.wants && (
                        <span className="mt-0.5 text-[13px] leading-[1.3] text-[var(--text-muted)]">
                          {c.wants}
                        </span>
                      )}
                      <span className="mt-auto pt-1.5 text-[14px] text-[#6fd6df] underline">
                        Add piece
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="mt-0.5 flex w-full items-baseline justify-between gap-2 text-[15px] font-semibold leading-[1.25] text-[var(--text)]">
                        <span>{c.main}</span>
                        <span className="flex-none tabular-nums">{c.levelText}</span>
                      </span>
                      {c.subs.length === 0 && (
                        <span className="mt-1 text-[13px] text-[var(--text-dim)]">
                          No sub attributes
                        </span>
                      )}
                      {c.subs.map((s, i) => (
                        <span
                          key={i}
                          className={`mt-0.5 flex w-full items-baseline justify-between gap-2 text-[13px] leading-[1.35] ${
                            LINE_TONE[tips?.lines[i]?.verdict ?? "low"]
                          }`}
                        >
                          <span>{s.name}</span>
                          <span className="flex-none tabular-nums">{s.levelText}</span>
                        </span>
                      ))}
                      {tips?.text && (
                        <span
                          className={`mt-auto pt-1.5 text-[13px] font-semibold ${
                            tips.kind === "done"
                              ? "text-[var(--text-muted)]"
                              : tips.kind === "replace"
                                ? "text-[var(--warn)]"
                                : "text-[var(--text)]"
                          }`}
                        >
                          {tips.text}
                        </span>
                      )}
                    </>
                  )}
                </button>
              </li>

              {open === c.slot && (
                <li className="col-span-full rounded-md border border-[var(--border-bright)] bg-[var(--bg-2)] px-3.5 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <h4 className="font-title text-[17px] font-bold text-[var(--text)]">
                      Piece {c.roman}
                      <span className="ml-2.5 font-sans text-[14px] font-normal text-[var(--text-muted)]">
                        {c.setName}
                      </span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => setOpen(null)}
                      className="h-[34px] flex-none rounded-md bg-[var(--text)] px-3.5 text-[14px] font-semibold text-[var(--bg-2)] hover:brightness-110"
                    >
                      Done
                    </button>
                  </div>

                  {worn.length > 0 && (
                    <>
                      <p className={`${label} mt-2`}>Set</p>
                      <div role="group" aria-label="Set" className="mt-1 flex flex-wrap gap-1.5">
                        {worn.map((set) => (
                          <button
                            key={set.covenantId}
                            type="button"
                            aria-pressed={set.covenantId === c.covenantId}
                            onClick={() =>
                              awakenerId && setPieceSet(awakenerId, c.slot, set.covenantId)
                            }
                            className={`${choice} ${
                              set.covenantId === c.covenantId
                                ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg-2)]"
                                : "border-[var(--border)] text-[var(--text)] hover:border-[var(--border-bright)]"
                            }`}
                          >
                            {setName(set.covenantId)}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  <p className={`${label} mt-2`}>Main attribute</p>
                  <div
                    role="group"
                    aria-label="Main attribute"
                    className="mt-1 grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap"
                  >
                    {c.options.map((o) => {
                      const pressed = !c.empty && o.value === c.mainKey;
                      return (
                        <button
                          key={o.value}
                          type="button"
                          aria-pressed={pressed}
                          onClick={() => save(c, { mainStatKey: o.value })}
                          className={`${choice} ${
                            pressed
                              ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg-2)]"
                              : o.wanted
                                ? "border-[var(--gold)] text-[var(--gold-bright)] hover:bg-[var(--panel)]"
                                : "border-[var(--border)] text-[var(--text)] hover:border-[var(--border-bright)]"
                          }`}
                        >
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-[13px] text-[var(--text-muted)]">
                    {c.empty && "Pick the main attribute to add this piece. "}
                    {c.options.some((o) => o.wanted && o.value === c.mainKey)
                      ? "Wanted by this build."
                      : c.options.some((o) => o.wanted)
                        ? "Gold marks what this build wants here."
                        : goal
                          ? "Any main attribute works here for this build."
                          : ""}
                  </p>
                  {tips?.mainNote && (
                    <p
                      className={`mt-1 text-[14px] leading-[1.4] ${
                        tips.main === "replace" ? "text-[var(--warn)]" : "text-[var(--text)]"
                      }`}
                    >
                      {tips.mainNote}
                    </p>
                  )}

                  {!c.empty && (
                    <>
                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className={`${label} w-[104px]`}>Level</span>
                        <Stepper
                          name="main attribute level"
                          value={c.level}
                          text={c.levelText}
                          min={0}
                          max={MAX_MAIN_LEVEL}
                          onChange={(level) => save(c, { level })}
                        />
                      </div>

                      <p className={`${label} mt-3.5`}>Sub attributes</p>
                      <ul className="mt-1 space-y-1.5">
                        {Array.from(
                          { length: Math.min(MAX_SUB_LINES, c.subs.length + 1) },
                          (_, i) => {
                            const s = c.subs[i];
                            return (
                              <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                                <select
                                  aria-label={`Sub attribute ${i + 1}`}
                                  value={s?.statKey ?? ""}
                                  onChange={(e) => setSub(c, i, e.target.value)}
                                  className="h-[36px] min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg-3)] px-2 text-[14px] text-[var(--text)] sm:w-[210px] sm:flex-none"
                                >
                                  <option value="">
                                    {s ? "Remove this line" : "Add a sub attribute"}
                                  </option>
                                  {SUB_OPTIONS.map((o) => (
                                    <option key={o.value} value={o.value}>
                                      {o.label}
                                    </option>
                                  ))}
                                </select>
                                {s && (
                                  <>
                                    <Stepper
                                      name={`sub attribute ${i + 1} level`}
                                      value={s.level}
                                      text={s.levelText}
                                      min={1}
                                      max={MAX_SUB_LEVEL}
                                      onChange={(level) =>
                                        save(c, {
                                          substats: c.subs.map((x, j) => ({
                                            statKey: x.statKey,
                                            level: j === i ? level : x.level,
                                          })),
                                        })
                                      }
                                    />
                                    <span className="w-[58px] text-[14px] tabular-nums text-[var(--text-muted)]">
                                      {s.value}
                                    </span>
                                    {tips?.lines[i] && tips.main !== "replace" && (
                                      <span
                                        className={`text-[14px] font-semibold ${
                                          LINE_TONE[tips.lines[i].verdict]
                                        }`}
                                      >
                                        {tips.lines[i].text}
                                      </span>
                                    )}
                                  </>
                                )}
                              </li>
                            );
                          },
                        )}
                      </ul>
                      {tips?.rerollText && (
                        <p className="mt-2 text-[14px] leading-[1.4] text-[var(--text)]">
                          <b>{tips.rerollText}</b>
                          {tips.costText && (
                            <span className="ml-2 text-[13px] text-[var(--text-muted)]">
                              {tips.costText}
                            </span>
                          )}
                        </p>
                      )}

                      {awakenerId ? (
                        <>
                          <label
                            className={`mt-3.5 flex items-center gap-2 text-[14px] ${
                              canBind || c.bound
                                ? "cursor-pointer text-[var(--text)]"
                                : "text-[var(--text-dim)]"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={c.bound}
                              disabled={!canBind && !c.bound}
                              onChange={(e) =>
                                setBound(
                                  c.covenantId,
                                  c.copyId,
                                  c.slot,
                                  e.target.checked,
                                  awakenerId,
                                )
                              }
                              className="h-[18px] w-[18px] flex-none accent-[var(--gold)]"
                            />
                            Bound to {awakenerName}
                          </label>
                          <p className="mt-1 text-[13px] leading-[1.4] text-[var(--text-muted)]">
                            {canBind || c.bound
                              ? "A bound piece's main attribute is 50% higher, and only this Awakener can use it. Unbinding costs 10 pieces of the same set."
                              : `Binding unlocks at Keeper Lv ${COVENANT_BINDING_LEVEL}.`}
                          </p>
                        </>
                      ) : (
                        <p className="mt-3.5 text-[13px] leading-[1.4] text-[var(--text-muted)]">
                          Put this set on an Awakener to bind its pieces.
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          removePiece(c.covenantId, c.copyId, c.slot);
                          setOpen(null);
                        }}
                        className="mt-3 text-[14px] text-[var(--warn)] underline hover:brightness-110"
                      >
                        Remove this piece
                      </button>
                    </>
                  )}
                </li>
              )}
            </Fragment>
          );
        })}
      </ul>

      {totals && totals.entered > 0 && (
        <div className="mt-6 max-w-[720px]">
          <h3 className="font-title text-[16px] font-bold leading-tight text-[var(--text)]">
            What the pieces give
          </h3>
          <table className="mt-1.5 w-full border-collapse text-left text-[14px] leading-[1.35]">
            <thead>
              <tr className="text-[13px] text-[var(--text-muted)]">
                <th scope="col" className="py-1 pr-3 font-semibold">
                  Stat
                </th>
                <th scope="col" className="py-1 pr-3 font-semibold">
                  Main attribute on
                </th>
                <th scope="col" className="py-1 text-right font-semibold">
                  Sub attributes
                </th>
              </tr>
            </thead>
            <tbody>
              {totals.rows.map((r) => (
                <tr key={r.statKey} className="border-t border-[var(--border)] align-baseline">
                  <th
                    scope="row"
                    className={`py-1.5 pr-3 font-semibold ${
                      r.wanted ? "text-[var(--gold-bright)]" : "text-[var(--text)]"
                    }`}
                  >
                    {r.name}
                  </th>
                  <td className="py-1.5 pr-3 text-[var(--text)]">
                    {r.mains || <span className="text-[var(--text-dim)]">None</span>}
                  </td>
                  <td className="py-1.5 text-right tabular-nums text-[var(--text)]">
                    {r.subs || <span className="text-[var(--text-dim)]">None</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1.5 text-[13px] leading-[1.4] text-[var(--text-muted)]">
            Gold marks the stats this build wants. A bound main attribute is 50% higher.
          </p>
        </div>
      )}
    </section>
  );
}
