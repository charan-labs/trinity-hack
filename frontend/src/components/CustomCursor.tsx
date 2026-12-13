import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface Ripple {
  id: number;
  x: number;
  y: number;
}

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], [role="menuitem"], input, select, textarea, .paper-card-hover, img';

export const CustomCursor: React.FC = () => {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [ripples, setRipples] = useState<Ripple[]>([]);

  const pointerRef = useRef<HTMLDivElement>(null);
  const mousePos = useRef({ x: -100, y: -100 });
  const rafId = useRef<number | null>(null);
  const rippleCounter = useRef(0);

  useEffect(() => {
    const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const updateEnabled = () => setEnabled(finePointerQuery.matches);
    updateEnabled();

    finePointerQuery.addEventListener('change', updateEnabled);
    return () => finePointerQuery.removeEventListener('change', updateEnabled);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const animate = () => {
      if (pointerRef.current) {
        pointerRef.current.style.transform = `translate3d(${mousePos.current.x}px, ${mousePos.current.y}px, 0)`;
      }
      rafId.current = requestAnimationFrame(animate);
    };

    rafId.current = requestAnimationFrame(animate);

    const onMouseMove = (e: MouseEvent) => {
      mousePos.current.x = e.clientX;
      mousePos.current.y = e.clientY;
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === 'IFRAME') {
        setVisible(false);
        return;
      }
      setVisible((prev) => (prev ? prev : true));

      const isInteractive = Boolean(target?.closest(INTERACTIVE_SELECTOR));
      setHovering((prev) => (prev === isInteractive ? prev : isInteractive));
    };

    const onWindowBlur = () => setVisible(false);

    const onMouseDown = (e: MouseEvent) => {
      setPressed(true);
      const id = ++rippleCounter.current;
      setRipples((prev) => [...prev.slice(-3), { id, x: e.clientX, y: e.clientY }]);
      setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 450);
    };

    const onMouseUp = () => setPressed(false);
    const onMouseLeave = () => setVisible(false);
    const onMouseEnter = () => setVisible(true);

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mousedown', onMouseDown, { passive: true });
    window.addEventListener('mouseup', onMouseUp, { passive: true });
    window.addEventListener('blur', onWindowBlur);
    document.documentElement.addEventListener('mouseleave', onMouseLeave);
    document.documentElement.addEventListener('mouseenter', onMouseEnter);

    return () => {
      if (rafId.current !== null) cancelAnimationFrame(rafId.current);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onWindowBlur);
      document.documentElement.removeEventListener('mouseleave', onMouseLeave);
      document.documentElement.removeEventListener('mouseenter', onMouseEnter);
    };
  }, [enabled]);

  if (!enabled) return null;

  return createPortal(
    <div
      style={{ zIndex: 2147483647 }}
      className={`fixed inset-0 pointer-events-none transition-opacity duration-150 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      aria-hidden="true"
    >
      {/* Crisp Black -> Terracotta Orange Pointer Arrow */}
      <div
        ref={pointerRef}
        className="fixed top-0 left-0 will-change-transform"
        style={{ marginLeft: '-2px', marginTop: '-2px' }}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          className={`transition-transform duration-150 ease-out ${
            pressed ? 'scale-90' : hovering ? 'scale-110' : 'scale-100'
          }`}
          style={{
            filter: hovering
              ? 'drop-shadow(0 3px 10px rgba(232, 93, 63, 0.35))'
              : 'drop-shadow(0 3px 8px rgba(23, 20, 18, 0.22))',
          }}
        >
          <path
            d="M4 3L19.5 11.2L12.2 13.4L9.2 20.2L4 3Z"
            fill={hovering ? '#E85D3F' : '#171412'}
            stroke="#FFFDF9"
            strokeWidth="2"
            strokeLinejoin="round"
            className="transition-colors duration-150"
          />
        </svg>
      </div>

      {/* Click Feedback Ripples */}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="fixed w-7 h-7 rounded-full animate-cursor-ripple pointer-events-none"
          style={{
            left: `${r.x}px`,
            top: `${r.y}px`,
            border: '1.5px solid rgba(232, 93, 63, 0.85)',
            boxShadow: '0 0 12px rgba(232, 93, 63, 0.35)',
          }}
        />
      ))}
    </div>,
    document.body
  );
};
