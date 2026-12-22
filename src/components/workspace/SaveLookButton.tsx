import React, { useEffect, useRef, useState } from 'react';
import { usePublisher } from '../../context/PublisherContext';
import { captureSavedStyle } from '../../utils/savedStyles';
import type { PublisherElement } from '../../types/publisher';

/** The one Save look button: picture, WordArt and text all save the same way. */
export const SaveLookButton: React.FC<{ element: PublisherElement }> = ({ element }) => {
  const { saveSavedStyle } = usePublisher();
  const [saved, setSaved] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    []
  );

  const onSave = () => {
    const captured = captureSavedStyle(element);
    if (!captured) return;
    saveSavedStyle(captured);
    setSaved(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <>
      <button
        type="button"
        onClick={onSave}
        className="w-full min-h-[36px] rounded-[8px] border border-[#d3c9f9] bg-[#f4f2ff] px-2 py-1.5 text-[11px] font-semibold text-[#5c4bb8] hover:bg-[#efeafd] cursor-pointer"
      >
        {saved ? 'Saved ✓' : 'Save this look'}
      </button>
      <p className="text-[10px] leading-snug text-[#9aa4af]">
        Saved looks live in Brand ▸ Schemes ▸ Saved Styles.
      </p>
    </>
  );
};
