'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight, X } from 'lucide-react';

/** The one page header. `action` sits on the right (a button, a toggle). */
export function PageHeader({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="rc-display text-[34px] md:text-[42px] text-balance">{title}</h1>
        {sub && <p className="mt-1.5 text-[15px] max-w-[62ch]" style={{ color: 'var(--rc-ink-3)' }}>{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

/** A titled block. `href` puts a "see more" link in the title row. */
export function Section({ title, aside, href, hrefLabel, children }: { title: string; aside?: ReactNode; href?: string; hrefLabel?: string; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between gap-3 min-h-11 mb-1">
        <h2 className="rc-display text-[23px]">{title}</h2>
        {href ? (
          <Link href={href} className="inline-flex items-center gap-0.5 min-h-11 text-[15px] font-medium" style={{ color: 'var(--rc-blue)' }}>
            {hrefLabel}<ChevronRight className="w-4 h-4" aria-hidden />
          </Link>
        ) : aside && <span className="text-[14px]" style={{ color: 'var(--rc-ink-3)' }}>{aside}</span>}
      </div>
      {children}
    </section>
  );
}

/** Two to four choices of the same thing. */
export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: readonly { value: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-[13px] p-[3px]" style={{ background: 'var(--rc-paper-2)' }}>
      {options.map((o) => (
        <button
          key={o.value} type="button" aria-pressed={value === o.value} disabled={o.disabled} onClick={() => onChange(o.value)}
          className="min-h-10 px-3.5 rounded-[10px] text-[14px] font-medium transition-colors disabled:opacity-40"
          style={value === o.value ? { background: 'var(--rc-surface)', color: 'var(--rc-ink)', boxShadow: 'var(--rc-shadow-1)' } : { color: 'var(--rc-ink-3)' }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Bottom sheet on a phone, side panel on a desktop. A native modal <dialog>:
 * Escape, focus and the inert background come from the browser.
 */
export function BottomSheet({ open, onClose, title, sub, children }: { open: boolean; onClose: () => void; title: ReactNode; sub?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref} className="rc-sheet" aria-labelledby={id} onClose={onClose}
      {...({ closedby: 'any' } as object)}
      onClick={(e) => {
        // Browsers without `closedby` (Safari): a click outside the box closes it.
        if (e.target !== ref.current) return;
        const b = ref.current.getBoundingClientRect();
        if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) ref.current.close();
      }}
    >
      <div className="flex items-start justify-between gap-3 pl-5 pr-3 pt-4 pb-3" style={{ borderBottom: '1px solid var(--rc-line)' }}>
        <div className="min-w-0 pt-1">
          <h2 id={id} className="rc-display text-[26px]">{title}</h2>
          {sub && <p className="mt-1 text-[14px]" style={{ color: 'var(--rc-ink-3)' }}>{sub}</p>}
        </div>
        <button type="button" aria-label="Close" onClick={() => ref.current?.close()} className="rc-press grid place-items-center w-11 h-11 rounded-full shrink-0">
          <X className="w-5 h-5" aria-hidden />
        </button>
      </div>
      <div className="overflow-y-auto overscroll-contain px-5 py-5 flex-1">{children}</div>
    </dialog>
  );
}
