import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react';

interface CustomDatePickerProps {
  value: string;
  onChange: (formattedDisplay: string, isoValue: string) => void;
  disabled?: boolean;
  placeholder?: string;
  includeTime?: boolean;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseInitialDate(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const dt = new Date(`${trimmed}T00:00:00`);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(trimmed);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export const CustomDatePicker: React.FC<CustomDatePickerProps> = ({
  value,
  onChange,
  disabled = false,
  placeholder = 'Select date',
  includeTime = false,
}) => {
  const [open, setOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const parsedSelected = useMemo(() => parseInitialDate(value), [value]);

  const [viewYear, setViewYear] = useState(() =>
    (parsedSelected ?? new Date()).getFullYear()
  );
  const [viewMonth, setViewMonth] = useState(() =>
    (parsedSelected ?? new Date()).getMonth()
  );
  const [timeStr, setTimeStr] = useState(() => {
    if (parsedSelected) {
      return `${pad2(parsedSelected.getHours())}:${pad2(parsedSelected.getMinutes())}`;
    }
    return '09:30';
  });

  useEffect(() => {
    if (parsedSelected) {
      setViewYear(parsedSelected.getFullYear());
      setViewMonth(parsedSelected.getMonth());
      if (includeTime) {
        setTimeStr(`${pad2(parsedSelected.getHours())}:${pad2(parsedSelected.getMinutes())}`);
      }
    }
  }, [parsedSelected, includeTime]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setTimeOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setTimeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{
      year: number;
      month: number;
      day: number;
      inCurrentMonth: boolean;
    }> = [];

    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
      const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
      cells.push({
        year: prevYear,
        month: prevMonth,
        day: daysInPrevMonth - i,
        inCurrentMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        year: viewYear,
        month: viewMonth,
        day: d,
        inCurrentMonth: true,
      });
    }

    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
      cells.push({
        year: nextYear,
        month: nextMonth,
        day: d,
        inCurrentMonth: false,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const emitSelection = (year: number, month: number, day: number, timeValue: string) => {
    const [hh = '09', mm = '30'] = timeValue.split(':');
    const dateObj = new Date(year, month, day, Number(hh), Number(mm), 0);
    const yyyyMmDd = `${year}-${pad2(month + 1)}-${pad2(day)}`;
    if (includeTime) {
      const iso = `${yyyyMmDd}T${pad2(Number(hh))}:${pad2(Number(mm))}:00+05:30`;
      const display = dateObj.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      onChange(display, iso);
    } else {
      const display = dateObj.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      onChange(display, yyyyMmDd);
    }
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const today = new Date();
  const displayValue = useMemo(() => {
    if (!value) return '';
    if (includeTime && parsedSelected) {
      const datePart = parsedSelected.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      const timePart = parsedSelected.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      return `${datePart}, ${timePart}`;
    }
    return value;
  }, [value, includeTime, parsedSelected]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={`w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border text-left flex items-center justify-between gap-2 transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed ${
          open
            ? 'border-[#E85D3F] ring-2 ring-[#E85D3F]/20'
            : 'border-[#E4DDD0] hover:border-[#CFC5B4]'
        }`}
      >
        <span className={displayValue ? 'text-[#171412] font-medium truncate' : 'text-[#8C8275]'}>
          {displayValue || placeholder}
        </span>
        <Calendar className="w-4 h-4 text-[#E85D3F] shrink-0" />
      </button>

      {open && (
        <div className="absolute z-50 left-0 mt-1.5 w-72 rounded-2xl bg-[#FFFDF9] border border-[#DFD7C8] shadow-xl p-3.5 space-y-3">
          {/* Month / Year Header */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFE9DE]">
            <span className="font-display font-bold text-sm text-[#171412]">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="p-1.5 rounded-lg hover:bg-[#F4EFE6] text-[#635B52] hover:text-[#171412] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="p-1.5 rounded-lg hover:bg-[#F4EFE6] text-[#635B52] hover:text-[#171412] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((wd) => (
              <span
                key={wd}
                className="font-mono-code text-[10px] font-bold uppercase text-[#8C8275] py-1"
              >
                {wd}
              </span>
            ))}
          </div>

          {/* Day Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {calendarCells.map((cell) => {
              const isSelected =
                parsedSelected &&
                parsedSelected.getFullYear() === cell.year &&
                parsedSelected.getMonth() === cell.month &&
                parsedSelected.getDate() === cell.day;
              const isToday =
                today.getFullYear() === cell.year &&
                today.getMonth() === cell.month &&
                today.getDate() === cell.day;

              return (
                <button
                  key={`${cell.year}-${cell.month}-${cell.day}`}
                  type="button"
                  onClick={() => {
                    emitSelection(cell.year, cell.month, cell.day, timeStr);
                    if (!includeTime) setOpen(false);
                  }}
                  className={`h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center ${
                    isSelected
                      ? 'bg-[#E85D3F] text-[#FFFDF9] shadow-2xs'
                      : isToday
                      ? 'border border-[#E85D3F] text-[#B83B20] bg-[#FCEEE9]/50 hover:bg-[#FCEEE9]'
                      : cell.inCurrentMonth
                      ? 'text-[#171412] hover:bg-[#F4EFE6]'
                      : 'text-[#B8AFA3] hover:bg-[#FAF7F2]'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Optional Time Selector */}
          {includeTime && (() => {
            const [curHour = '09', curMin = '30'] = timeStr.split(':');
            const applyTime = (nextH: string, nextM: string) => {
              const nextTime = `${nextH}:${nextM}`;
              setTimeStr(nextTime);
              const base = parsedSelected ?? new Date(viewYear, viewMonth, today.getDate());
              emitSelection(base.getFullYear(), base.getMonth(), base.getDate(), nextTime);
            };
            return (
              <div className="relative pt-2 border-t border-[#EFE9DE] flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono-code text-[10px] font-bold uppercase text-[#635B52]">
                  <Clock className="w-3.5 h-3.5 text-[#E85D3F]" />
                  Time
                </span>
                <button
                  type="button"
                  onClick={() => setTimeOpen((v) => !v)}
                  className={`px-3 py-1.5 text-xs font-mono-code font-semibold rounded-lg bg-[#FAF7F2] border text-[#171412] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    timeOpen
                      ? 'border-[#E85D3F] ring-2 ring-[#E85D3F]/20'
                      : 'border-[#E4DDD0] hover:border-[#CFC5B4]'
                  }`}
                >
                  <span>{curHour}:{curMin}</span>
                  <Clock className="w-3 h-3 text-[#8C8275]" />
                </button>

                {timeOpen && (
                  <div className="absolute right-0 bottom-full mb-1.5 z-50 w-44 rounded-2xl bg-[#FFFDF9] border border-[#DFD7C8] shadow-xl p-2.5 grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <span className="block text-center font-mono-code text-[10px] font-bold uppercase text-[#8C8275]">
                        Hr
                      </span>
                      <div className="max-h-40 overflow-y-auto no-scrollbar space-y-0.5 pr-0.5">
                        {Array.from({ length: 24 }, (_, i) => pad2(i)).map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => applyTime(h, curMin)}
                            className={`w-full py-1 rounded-lg font-mono-code text-xs font-semibold cursor-pointer transition-colors ${
                              curHour === h
                                ? 'bg-[#E85D3F] text-[#FFFDF9]'
                                : 'text-[#171412] hover:bg-[#F4EFE6]'
                            }`}
                          >
                            {h}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1 border-l border-[#EFE9DE] pl-2">
                      <span className="block text-center font-mono-code text-[10px] font-bold uppercase text-[#8C8275]">
                        Min
                      </span>
                      <div className="max-h-40 overflow-y-auto no-scrollbar space-y-0.5">
                        {Array.from({ length: 60 }, (_, i) => pad2(i)).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              applyTime(curHour, m);
                              setTimeOpen(false);
                            }}
                            className={`w-full py-1 rounded-lg font-mono-code text-xs font-semibold cursor-pointer transition-colors ${
                              curMin === m
                                ? 'bg-[#E85D3F] text-[#FFFDF9]'
                                : 'text-[#171412] hover:bg-[#F4EFE6]'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Footer Actions */}
          <div className="pt-2 border-t border-[#EFE9DE] flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                onChange('', '');
                setOpen(false);
              }}
              className="font-semibold text-[#635B52] hover:text-[#171412] px-2 py-1 rounded-lg hover:bg-[#F4EFE6] cursor-pointer"
            >
              Clear
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setViewYear(now.getFullYear());
                  setViewMonth(now.getMonth());
                  emitSelection(now.getFullYear(), now.getMonth(), now.getDate(), timeStr);
                  if (!includeTime) setOpen(false);
                }}
                className="font-semibold text-[#2A6F5B] hover:text-[#215747] px-2 py-1 rounded-lg hover:bg-[#E9F3EF] cursor-pointer"
              >
                Today
              </button>
              {includeTime && (
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="font-semibold text-[#FFFDF9] bg-[#171412] hover:bg-[#2C2622] px-2.5 py-1 rounded-lg cursor-pointer"
                >
                  Done
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
