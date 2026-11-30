/**
 * One labelled segment of the Create bar: a caption over a value, with an optional chevron.
 *
 * It lives in its own file because two components draw it. The Look segment moved into `LookMenu` when preview framing
 * became per-style data, and a second copy of this markup would have drifted from the other four the first time
 * someone nudged the truncation width — which is exactly the kind of drift nobody sees in a screenshot until a label
 * is a character longer than the one that was tested.
 */
import React from 'react';
import { ChevronDown } from 'lucide-react';

export const BarSegment: React.FC<{ label: string; value: string; chevron?: boolean }> = ({
  label,
  value,
  chevron,
}) => (
  <span className="flex min-w-0 flex-col leading-tight">
    <span className="text-2xs font-medium text-ink-muted">{label}</span>
    <span className="flex items-center gap-1 text-meta font-semibold text-ink">
      <span className="max-w-[88px] truncate md:max-w-[112px]">{value}</span>
      {chevron && <ChevronDown size={11} className="shrink-0 text-ink-faint" aria-hidden />}
    </span>
  </span>
);
