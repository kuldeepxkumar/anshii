import { useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { FOREVER_MONTHS, FOREVER_WEEKDAYS } from '../../data/forever';
import {
  formatIsoDate,
  getMonthGridCells,
  getTodayIsoDate,
  parseIsoDate,
} from '../../utils/foreverHelpers';

interface GardenCalendarProps {
  selected: string | null;
  marked: Set<string>;
  onSelect: (isoDate: string) => void;
  onClose?: () => void;
}

export function GardenCalendar({
  selected,
  marked,
  onSelect,
  onClose,
}: GardenCalendarProps) {
  const today = getTodayIsoDate();
  const initial = parseIsoDate(selected ?? today);
  const [cursor, setCursor] = useState<{ year: number; month: number }>({
    year: initial.year,
    month: initial.month,
  });
  const [pickingMonth, setPickingMonth] = useState(false);

  const shiftMonth = (delta: number) => {
    setCursor(({ year, month }) => {
      const next = month + delta;
      if (next < 1) return { year: year - 1, month: 12 };
      if (next > 12) return { year: year + 1, month: 1 };
      return { year, month: next };
    });
  };

  const navBtnClass =
    'grid size-7 place-items-center rounded-full text-card-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring';

  return (
    <section
      aria-label="Calendar"
      className="w-[min(16.25rem,calc(100vw-1.5rem))] rounded-2xl border border-gold bg-card/95 p-2.5 text-card-foreground shadow-[0_8px_24px_rgba(60,10,40,0.38)] backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          className={navBtnClass}
          onClick={() =>
            pickingMonth
              ? setCursor((c) => ({ ...c, year: c.year - 1 }))
              : shiftMonth(-1)
          }
          aria-label={pickingMonth ? 'Previous year' : 'Previous month'}
        >
          <ChevronLeft className="size-4" />
        </button>

        <button
          type="button"
          className="rounded-md px-1.5 py-0.5 text-base font-semibold hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
          onClick={() => setPickingMonth((v) => !v)}
          aria-expanded={pickingMonth}
          aria-label="Choose month and year"
        >
          {pickingMonth
            ? cursor.year
            : `${FOREVER_MONTHS[cursor.month - 1] ?? ''} ${cursor.year}`}
        </button>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            className={navBtnClass}
            onClick={() =>
              pickingMonth
                ? setCursor((c) => ({ ...c, year: c.year + 1 }))
                : shiftMonth(1)
            }
            aria-label={pickingMonth ? 'Next year' : 'Next month'}
          >
            <ChevronRight className="size-4" />
          </button>

          {onClose && (
            <button
              type="button"
              className={navBtnClass}
              onClick={onClose}
              aria-label="Close calendar"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {pickingMonth ? (
        <div className="mt-1.5 grid grid-cols-3 gap-1">
          {FOREVER_MONTHS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setCursor((c) => ({ ...c, month: idx + 1 }));
                setPickingMonth(false);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors hover:bg-secondary ${
                idx + 1 === cursor.month
                  ? 'bg-primary text-primary-foreground hover:bg-primary'
                  : ''
              }`}
            >
              {label.slice(0, 3)}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-1 grid grid-cols-7 gap-y-0.5 text-center">
          {FOREVER_WEEKDAYS.map((day) => (
            <div key={day} className="py-0.5 text-[11px] font-semibold text-muted-foreground">
              {day}
            </div>
          ))}
          {getMonthGridCells(cursor.year, cursor.month).map((dayNum, idx) => {
            if (dayNum === null) {
              return <div key={`blank-${idx}`} />;
            }
            const iso = formatIsoDate(cursor.year, cursor.month, dayNum);
            const hasEntries = marked.has(iso);
            const isSelected = iso === selected;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => onSelect(iso)}
                aria-label={`${dayNum} ${FOREVER_MONTHS[cursor.month - 1] ?? ''} ${cursor.year}${
                  hasEntries ? ', has memories' : ''
                }`}
                aria-pressed={isSelected}
                className={`cal-day-btn relative mx-auto grid h-7 w-7 place-items-center rounded-full text-[13px] font-semibold transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring ${
                  isSelected
                    ? 'bg-primary text-primary-foreground hover:bg-primary'
                    : iso === today
                      ? 'ring-1 ring-primary'
                      : ''
                }`}
              >
                {dayNum}
                {hasEntries && (
                  <span
                    aria-hidden="true"
                    className={`absolute -bottom-0.5 text-[9px] leading-none ${
                      isSelected ? 'text-gold' : 'text-primary'
                    }`}
                  >
                    ✿
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
