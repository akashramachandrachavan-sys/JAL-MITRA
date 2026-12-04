import { Check, ChevronDown, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SelectBoxProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly SelectOption[];
  placeholder: string;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
}

/**
 * Pure-white custom dropdown box that replaces dark/translucent OS native <select> popups
 * with a clean, spacious, searchable, keyboard-accessible list.
 */
export function SelectBox({
  id,
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
  searchable = false,
  searchPlaceholder = 'Search…',
  emptyText = 'No matches',
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
}: SelectBoxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || (o.sublabel && o.sublabel.toLowerCase().includes(q)),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(
      Math.max(
        0,
        filtered.findIndex((o) => o.value === value),
      ),
    );
    if (searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }

    function onDocPointer(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    }
    function onDocKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', onDocPointer);
    document.addEventListener('keydown', onDocKey);
    return () => {
      document.removeEventListener('mousedown', onDocPointer);
      document.removeEventListener('keydown', onDocKey);
    };
  }, [open, searchable, filtered, value]);

  function selectOption(optValue: string) {
    onChange(optValue);
    setOpen(false);
    setQuery('');
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (disabled) return;
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && filtered[activeIndex]) {
      e.preventDefault();
      selectOption(filtered[activeIndex]!.value);
    }
  }

  return (
    <div ref={rootRef} className="relative" onKeyDown={onKeyDown}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-md border bg-surface px-3.5 text-left text-base transition-colors ${
          disabled
            ? 'cursor-not-allowed border-line bg-canvas/60 text-ink-faint'
            : ariaInvalid
              ? 'border-alert-700 bg-alert-50 text-ink'
              : open
                ? 'border-brand-700 text-ink ring-2 ring-brand-100'
                : 'border-line-strong text-ink hover:border-brand-600'
        }`}
      >
        <span className={`min-w-0 flex-1 truncate ${selected ? 'font-semibold text-ink' : 'text-ink-faint'}`}>
          {selected ? (
            <>
              <span>{selected.label}</span>
              {selected.sublabel && <span className="ms-1.5 text-sm font-normal text-ink-faint">({selected.sublabel})</span>}
            </>
          ) : (
            placeholder
          )}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4.5 shrink-0 text-ink-soft transition-transform duration-150 ${open ? 'rotate-180 text-brand-700' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute start-0 end-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-lg border border-line bg-surface shadow-xl"
        >
          {searchable && (
            <div className="border-b border-line bg-surface p-2">
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
                />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  placeholder={searchPlaceholder}
                  className="block min-h-10 w-full rounded-md border border-line bg-canvas/50 pe-3 ps-9 text-sm text-ink placeholder:text-ink-faint focus:border-brand-700 focus:bg-surface focus:outline-none"
                />
              </div>
            </div>
          )}

          <ul className="max-h-[12.75rem] divide-y divide-line/50 overflow-y-auto bg-surface py-1">
            {filtered.length === 0 ? (
              <li className="px-4 py-2.5 text-sm text-ink-faint">{emptyText}</li>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === activeIndex;
                return (
                  <li key={opt.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => selectOption(opt.value)}
                      className={`flex min-h-10 w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-sm transition-colors ${
                        isSelected
                          ? 'bg-brand-50 font-bold text-brand-700'
                          : isHighlighted
                            ? 'bg-canvas font-semibold text-ink'
                            : 'bg-surface font-semibold text-ink hover:bg-canvas'
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{opt.label}</span>
                        {opt.sublabel && (
                          <span className="block truncate text-xs font-normal text-ink-faint">{opt.sublabel}</span>
                        )}
                      </span>
                      {isSelected && <Check aria-hidden="true" className="size-4 shrink-0 text-brand-700" strokeWidth={2.5} />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
