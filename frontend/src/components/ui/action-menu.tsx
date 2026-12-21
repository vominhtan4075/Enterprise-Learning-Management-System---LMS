'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

// Native popovers stay above sticky cells and outside scroll clipping.
export function ActionMenu({
  label,
  trigger,
  children,
  className,
  align = 'right',
}: {
  label: string;
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
  align?: 'left' | 'right';
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event.target !== menu.current) menu.current?.hidePopover();
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);
  return (
    <>
      <button
        ref={button}
        type="button"
        popoverTarget={id}
        aria-label={label}
        title={label}
        className={className}
      >
        {trigger}
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        aria-label={label}
        className="fixed inset-auto m-0 w-52 max-w-[calc(100vw-1rem)] overflow-auto rounded border border-[var(--border-default)] bg-white p-1 text-left text-[13px] font-medium text-[var(--text-primary)] shadow-lg [&>*]:flex [&>*]:min-h-10 [&>*]:w-full [&>*]:items-center [&>*]:gap-2.5 [&>*]:rounded-sm [&>*]:px-3 [&>*:hover]:bg-[var(--bg-subtle)] md:[&>*]:min-h-9"
        onBeforeToggle={(event) => {
          const popup = event.currentTarget;
          const anchor = button.current;
          if (!anchor || event.newState !== 'open') return;
          const box = anchor.getBoundingClientRect();
          const below = window.innerHeight - box.bottom;
          const above = below < 212 && box.top > below;
          popup.style.maxHeight =
            Math.max(0, (above ? box.top : below) - 12) + 'px';
          popup.style.top = (above ? box.top - 4 : box.bottom + 4) + 'px';
          popup.style.left = (align === 'left' ? box.left : box.right) + 'px';
          popup.style.transform = `translate(${align === 'left' ? 0 : -100}%, ${above ? -100 : 0}%)`;
        }}
        onToggle={(event) => setOpen(event.newState === 'open')}
        onClick={(event) => {
          if ((event.target as Element).closest('button, a'))
            event.currentTarget.hidePopover();
        }}
      >
        {children}
      </div>
    </>
  );
}
