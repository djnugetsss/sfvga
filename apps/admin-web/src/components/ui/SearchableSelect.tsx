'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
export interface SearchableSelectOption {
  value: string;
  label: string;
  description?: string;
  searchText?: string;
}
export function SearchableSelect({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select an option…',
  searchPlaceholder = 'Search…',
  emptyMessage = 'No matches found.',
  disabled = false,
}: {
  label: string;
  value: string;
  options: SearchableSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [search, setSearch] = useState('');
  const id = useId(),
    trigger = useRef<HTMLButtonElement>(null),
    input = useRef<HTMLInputElement>(null),
    panel = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);
  const filtered = useMemo(
    () =>
      options.filter((option) =>
        `${option.label} ${option.description ?? ''} ${option.searchText ?? ''}`
          .toLocaleLowerCase()
          .includes(search.trim().toLocaleLowerCase()),
      ),
    [options, search],
  );
  useEffect(() => {
    if (!open) return;
    const y = window.scrollY,
      body = document.body,
      triggerElement = trigger.current;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    Object.assign(body.style, {
      position: 'fixed',
      top: `-${y}px`,
      width: '100%',
      overflow: 'hidden',
    });
    // Opening a picker should not summon the keyboard or zoom the page on phones.
    if (window.matchMedia?.('(pointer: fine)').matches)
      input.current?.focus({ preventScroll: true });
    else panel.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
      if (event.key !== 'Tab' || !panel.current) return;
      const controls = Array.from(
        panel.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex="0"]',
        ),
      );
      const first = controls[0],
        last = controls[controls.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === panel.current)
      ) {
        event.preventDefault();
        last?.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || document.activeElement === panel.current)
      ) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', escape);
    return () => {
      Object.assign(body.style, previous);
      window.scrollTo(0, y);
      document.removeEventListener('keydown', escape);
      if (triggerElement?.isConnected) triggerElement.focus({ preventScroll: true });
    };
  }, [open]);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-base font-semibold text-ink">{label}</span>
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setSearch('');
          setOpen(true);
        }}
        className="flex min-h-12 min-w-0 w-full items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-left text-base"
      >
        <span className="min-w-0">
          <span className="block truncate">{selected?.label ?? placeholder}</span>
          {selected?.description ? (
            <span className="block truncate text-sm text-muted">{selected.description}</span>
          ) : null}
        </span>
        <span aria-hidden>⌄</span>
      </button>
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-x-0 top-0 z-[110] flex items-center justify-center bg-brandStrong/45 p-3 sm:p-6"
              style={{ height: 'var(--sfvga-visible-height, 100dvh)' }}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setOpen(false);
              }}
            >
              <div
                ref={panel}
                id={id}
                role="dialog"
                aria-modal="true"
                aria-labelledby={`${id}-title`}
                tabIndex={-1}
                className="flex min-h-0 w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-canvas shadow-xl outline-none"
                style={{ maxHeight: 'calc(var(--sfvga-visible-height, 100dvh) - 2rem)' }}
              >
                <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
                  <h2 id={`${id}-title`} className="text-xl">
                    {label}
                  </h2>
                  <button
                    type="button"
                    className="min-h-12 shrink-0 rounded-xl border border-border px-4 text-base"
                    onClick={() => setOpen(false)}
                  >
                    Close
                  </button>
                </header>
                <div className="shrink-0 border-b border-border p-3">
                  <input
                    ref={input}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    className="min-h-12 min-w-0 w-full rounded-xl border border-border bg-surface px-3 py-2 text-base outline-none focus:border-accentStrong"
                  />
                </div>
                <div
                  role="listbox"
                  aria-label={label}
                  className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
                  style={{ WebkitOverflowScrolling: 'touch' }}
                >
                  {filtered.length ? (
                    filtered.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        role="option"
                        aria-selected={option.value === value}
                        onClick={() => {
                          onChange(option.value);
                          setOpen(false);
                        }}
                        className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left text-base hover:bg-accentSoft focus:bg-accentSoft ${option.value === value ? 'bg-accentSoft' : ''}`}
                      >
                        <span className="min-w-0 break-words">
                          <span className="block font-medium">{option.label}</span>
                          {option.description ? (
                            <span className="mt-1 block text-sm text-muted">
                              {option.description}
                            </span>
                          ) : null}
                        </span>
                        {option.value === value ? <span aria-hidden>✓</span> : null}
                      </button>
                    ))
                  ) : (
                    <p className="p-6 text-center text-muted">{emptyMessage}</p>
                  )}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
