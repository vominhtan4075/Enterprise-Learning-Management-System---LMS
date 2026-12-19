'use client';

import { useRef, useState, type PointerEvent } from 'react';
import styles from './ai-tutor-button.module.css';

type Side = 'left' | 'right';
type Drag = {
  pointerId: number;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  moved: boolean;
};

export function AiTutorButton({
  hidden,
  aboveControls,
  onOpen,
}: {
  hidden: boolean;
  aboveControls: boolean;
  onOpen: () => void;
}) {
  const [side, setSide] = useState<Side>('right');
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    button.setPointerCapture(event.pointerId);
    suppressClick.current = false;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      moved: false,
    };
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    // Allow a little finger movement when tapping to open the tutor.
    const distance = Math.hypot(event.clientX - current.startX, event.clientY - current.startY);
    if (!current.moved && distance < 6) return;
    current.moved = true;
    const button = event.currentTarget;
    const maxLeft = document.documentElement.clientWidth - button.offsetWidth;
    const maxTop = window.innerHeight - button.offsetHeight;
    setPosition({
      left: Math.max(0, Math.min(event.clientX - current.offsetX, maxLeft)),
      top: Math.max(0, Math.min(event.clientY - current.offsetY, maxTop)),
    });
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    drag.current = null;
    suppressClick.current = current.moved;
    if (current.moved && event.type === 'pointerup') {
      const centerX = event.clientX - current.offsetX + event.currentTarget.offsetWidth / 2;
      setSide(centerX < document.documentElement.clientWidth / 2 ? 'left' : 'right');
    }
    setPosition(null);
  }

  if (hidden) return null;

  return (
    <button
      type="button"
      aria-label="Hỏi AI Tutor"
      aria-haspopup="dialog"
      aria-keyshortcuts="ArrowLeft ArrowRight"
      title="Hỏi AI Tutor · Kéo để đổi góc"
      className={styles.button}
      data-side={side}
      data-dev={process.env.NODE_ENV === 'development' || undefined}
      data-controls={aboveControls}
      data-dragging={Boolean(position)}
      style={position ?? undefined}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onLostPointerCapture={finishDrag}
      onClick={(event) => {
        if (event.detail && suppressClick.current) return;
        onOpen();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        setSide(event.key === 'ArrowLeft' ? 'left' : 'right');
      }}
    >
      <svg aria-hidden="true" viewBox="0 0 32 32" className="pointer-events-none size-8" fill="currentColor">
        <path d="M15 5.5C8.2 5.5 3 10 3 16c0 3.1 1.4 5.7 3.7 7.6L5.5 28l6.2-2A14 14 0 0 0 15 26.5c6.8 0 12-4.5 12-10.5S21.8 5.5 15 5.5Z" />
        <path d="M11.5 15v2m7-2v2" stroke="var(--accent)" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M25 1c.8 4.4 1.6 5.2 6 6-4.4.8-5.2 1.6-6 6-.8-4.4-1.6-5.2-6-6 4.4-.8 5.2-1.6 6-6Z" fill="#b5f3d6" stroke="var(--accent)" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
