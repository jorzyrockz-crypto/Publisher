import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { liveUiScale, toLayoutPx } from '../../utils/uiScale';

/** The widest menu this shell hangs off an anchor. Layout pixels — compared with the window after scaling. */
const MENU_WIDTH = 260;

interface FloatingDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  className?: string;
  placement?: 'down' | 'up';
}

export const FloatingDropdown: React.FC<FloatingDropdownProps> = ({
  isOpen,
  onClose,
  anchorRef,
  children,
  className = '',
  placement = 'down',
}) => {
  const [coords, setCoords] = useState<{ top?: number; bottom?: number; left: number }>({
    top: 0,
    left: 0,
  });
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || !anchorRef.current) return;

    const updatePosition = () => {
      if (!anchorRef.current) return;
      const rect = anchorRef.current.getBoundingClientRect();
      // The anchor rect is visual pixels and the menu is positioned in layout pixels: clamp in visual,
      // then convert. Its own width is layout, so it has to be scaled up to compare with the window.
      const scale = liveUiScale();
      const left = Math.min(rect.left, window.innerWidth - MENU_WIDTH * scale - 8 * scale);
      if (placement === 'up') {
        setCoords({
          bottom: toLayoutPx(window.innerHeight - rect.top + 6 * scale),
          left: toLayoutPx(Math.max(8 * scale, left)),
        });
      } else {
        setCoords({
          top: toLayoutPx(rect.bottom + 6 * scale),
          left: toLayoutPx(Math.max(8 * scale, left)),
        });
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        anchorRef.current &&
        !anchorRef.current.contains(target)
      ) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, anchorRef, onClose, placement]);

  if (!isOpen) return null;

  return createPortal(
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        ...(coords.top !== undefined ? { top: `${coords.top}px` } : {}),
        ...(coords.bottom !== undefined ? { bottom: `${coords.bottom}px` } : {}),
        left: `${coords.left}px`,
        zIndex: 9999,
      }}
      className={`bg-surface border border-line shadow-[0_10px_32px_rgba(22,26,34,0.14)] rounded-[12px] animate-in fade-in zoom-in-95 duration-150 ${className}`}
    >
      {children}
    </div>,
    document.body
  );
};
