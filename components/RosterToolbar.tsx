"use client";

/* The row above every Roster list: the tabs with how many each holds, then the
   search, the filters and the two buttons that own or clear what is listed. */

export type RosterTab = "awakeners" | "wheels" | "covenants" | "posses" | "selectors";
export type WheelRarityFilter = "ALL" | "MYTHIC" | "SSR" | "SR" | "R" | "N";

export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** What the group filters, for screen readers. */
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex w-full rounded-md border border-[var(--border)] sm:w-auto"
    >
      {options.map((o) => {
        const pressed = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(o.value)}
            className={`h-[38px] flex-1 whitespace-nowrap rounded-[5px] px-1.5 text-[14px] font-semibold transition-colors sm:h-[32px] sm:flex-none sm:px-3 ${
              pressed
                ? "bg-[var(--text)] text-[var(--bg-2)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const bulk =
  "min-h-[40px] flex-1 rounded-md border border-[var(--border)] bg-[var(--panel)] px-2 py-1 text-[14px] font-semibold leading-[1.2] text-[var(--text)] transition-colors disabled:cursor-default disabled:opacity-40 sm:min-h-0 sm:flex-none sm:border-0 sm:bg-transparent sm:p-0 sm:font-normal sm:leading-normal sm:text-[#6fd6df] sm:underline sm:hover:text-[var(--text)] sm:disabled:hover:text-[#6fd6df]";

export default function RosterToolbar({
  tabs,
  tab,
  onTab,
  countLine,
  filters,
}: {
  tabs: { key: RosterTab; label: string; count: number }[];
  tab: RosterTab;
  onTab: (tab: RosterTab) => void;
  /** "21 shown, 26 of 63 owned". Empty while the saved collection loads. */
  countLine: string;
  /** The search and filter row. Left out on a tab that has nothing to filter. */
  filters?: {
    search: string;
    onSearch: (value: string) => void;
    ownedOnly: boolean;
    onOwnedOnly: (value: boolean) => void;
    realm?: {
      value: string;
      options: { value: string; label: string }[];
      onChange: (value: string) => void;
    };
    rarity?: {
      value: WheelRarityFilter;
      options: { value: WheelRarityFilter; label: string }[];
      onChange: (value: WheelRarityFilter) => void;
    };
    ownAllLabel: string;
    onOwnAll: () => void;
    onOwnNone: () => void;
    /** Nothing is listed, so there is nothing to own or clear. */
    empty: boolean;
  };
}) {
  return (
    <div className="mb-4">
      <div className="flex items-end gap-x-6 border-b border-[var(--border)]">
        <div
          role="group"
          aria-label="Roster lists"
          className="flex min-w-0 flex-1 justify-between gap-x-2 overflow-x-auto [scrollbar-width:none] sm:justify-start sm:gap-x-6 [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((t) => {
            const pressed = t.key === tab;
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={pressed}
                onClick={() => onTab(t.key)}
                className={`flex-none whitespace-nowrap border-b-2 pb-[9px] pt-[11px] text-[14px] transition-colors sm:text-[15px] ${
                  pressed
                    ? "border-[var(--text)] font-bold text-[var(--text)]"
                    : "border-transparent text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                {t.label}
                {/* Five tabs fill a phone's width, so the counts wait for a wider screen. */}
                <span className="hidden text-[13px] font-normal text-[var(--text-muted)] sm:inline">
                  {" "}
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>
        {countLine && (
          <span className="hidden flex-none whitespace-nowrap pb-[10px] text-[14px] text-[var(--text-muted)] lg:inline">
            {countLine}
          </span>
        )}
      </div>

      {filters && (
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 pt-2.5">
          <input
            type="search"
            value={filters.search}
            onChange={(e) => filters.onSearch(e.target.value)}
            aria-label="Search this tab"
            placeholder="Search by name"
            className="h-[40px] w-full rounded-md border border-[var(--border)] bg-[var(--bg-2)] px-2.5 text-[14px] text-[var(--text)] placeholder-[var(--text-dim)] focus:border-[var(--gold)] focus:outline-none sm:h-[34px] sm:w-[200px]"
          />
          {filters.rarity && (
            <Segments
              label="Rarity"
              options={filters.rarity.options}
              value={filters.rarity.value}
              onChange={filters.rarity.onChange}
            />
          )}
          {filters.realm && (
            <Segments
              label="Realm"
              options={filters.realm.options}
              value={filters.realm.value}
              onChange={filters.realm.onChange}
            />
          )}
          <label className="flex h-[36px] cursor-pointer items-center gap-2 text-[14px] text-[var(--text)] sm:h-auto">
            <input
              type="checkbox"
              checked={filters.ownedOnly}
              onChange={(e) => filters.onOwnedOnly(e.target.checked)}
              className="h-[18px] w-[18px] accent-[var(--gold)]"
            />
            Owned only
          </label>
          {countLine && (
            <span className="ml-auto whitespace-nowrap text-[14px] text-[var(--text-muted)] sm:ml-0 lg:hidden">
              {countLine}
            </span>
          )}
          <span className="flex w-full gap-2 sm:ml-auto sm:w-auto sm:gap-3.5">
            <button
              type="button"
              className={bulk}
              disabled={filters.empty}
              onClick={filters.onOwnAll}
            >
              {filters.ownAllLabel}
            </button>
            <button
              type="button"
              className={bulk}
              disabled={filters.empty}
              onClick={filters.onOwnNone}
            >
              Own none of them
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
