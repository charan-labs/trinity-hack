import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus } from 'lucide-react';

interface AutocompleteInputProps {
  label: string;
  required?: boolean;
  value: string;
  onChange: (nextValue: string) => void;
  suggestions: string[];
  placeholder?: string;
  emptyHint?: string;
}

export const AutocompleteInput: React.FC<AutocompleteInputProps> = ({
  label,
  required = false,
  value,
  onChange,
  suggestions,
  placeholder,
  emptyHint = 'Start typing to add a new value...',
}) => {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const safeSuggestions = Array.isArray(suggestions) ? suggestions : [];
  const normalizedQuery = value.replace(/\s+/g, ' ').trim();
  const lowerQuery = normalizedQuery.toLowerCase();

  const filteredSuggestions = useMemo(() => {
    if (!lowerQuery) return safeSuggestions;
    return safeSuggestions.filter((item) => item.toLowerCase().includes(lowerQuery));
  }, [safeSuggestions, lowerQuery]);

  const hasExactMatch = useMemo(
    () =>
      normalizedQuery.length > 0 &&
      safeSuggestions.some((item) => item.toLowerCase() === lowerQuery),
    [safeSuggestions, normalizedQuery, lowerQuery]
  );

  const showAddOption = normalizedQuery.length >= 2 && !hasExactMatch;
  const totalOptions = filteredSuggestions.length + (showAddOption ? 1 : 0);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectValue = (next: string) => {
    onChange(next);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      setActiveIndex(0);
      e.preventDefault();
      return;
    }

    if (!open) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalOptions > 0) {
        setActiveIndex((prev) => (prev + 1) % totalOptions);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalOptions > 0) {
        setActiveIndex((prev) => (prev <= 0 ? totalOptions - 1 : prev - 1));
      }
    } else if (e.key === 'Enter') {
      if (activeIndex >= 0 && activeIndex < totalOptions) {
        e.preventDefault();
        if (activeIndex < filteredSuggestions.length) {
          selectValue(filteredSuggestions[activeIndex]);
        } else if (showAddOption) {
          selectValue(normalizedQuery);
        }
      } else if (totalOptions === 1 && filteredSuggestions.length === 1) {
        e.preventDefault();
        selectValue(filteredSuggestions[0]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const renderHighlighted = (text: string) => {
    if (!lowerQuery) return text;
    const idx = text.toLowerCase().indexOf(lowerQuery);
    if (idx === -1) return text;
    const before = text.slice(0, idx);
    const match = text.slice(idx, idx + lowerQuery.length);
    const after = text.slice(idx + lowerQuery.length);
    return (
      <>
        {before}
        <span className="font-bold text-[#E85D3F]">{match}</span>
        {after}
      </>
    );
  };

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
        {label} {required ? '*' : ''}
      </label>

      <div className="relative">
        <input
          type="text"
          required={required}
          value={value}
          onFocus={() => {
            setOpen(true);
            setActiveIndex(-1);
          }}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          className="w-full pl-3.5 pr-9 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F]"
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setOpen((v) => !v)}
          aria-label={`Toggle ${label} suggestions`}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#8C8275] hover:text-[#171412] cursor-pointer"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute z-40 left-0 right-0 mt-1 max-h-52 overflow-y-auto no-scrollbar rounded-xl bg-[#FFFDF9] border border-[#DFD7C8] shadow-lg py-1"
        >
          {filteredSuggestions.length === 0 && !showAddOption ? (
            <div className="px-3.5 py-2.5 text-xs text-[#8C8275]">{emptyHint}</div>
          ) : (
            <>
              {filteredSuggestions.map((item, idx) => {
                const isSelected = item.toLowerCase() === lowerQuery;
                const isActive = activeIndex === idx;
                return (
                  <button
                    key={item}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectValue(item);
                    }}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#FCEEE9] text-[#171412]'
                        : 'text-[#171412] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <span className="truncate">{renderHighlighted(item)}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0" />}
                  </button>
                );
              })}

              {showAddOption && (
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectValue(normalizedQuery);
                  }}
                  onMouseEnter={() => setActiveIndex(filteredSuggestions.length)}
                  className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center gap-1.5 border-t border-[#EFE9DE] cursor-pointer transition-colors ${
                    activeIndex === filteredSuggestions.length
                      ? 'bg-[#FCEEE9] text-[#B83B20]'
                      : 'text-[#E85D3F] hover:bg-[#FAF7F2]'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Add &ldquo;{normalizedQuery}&rdquo;</span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
