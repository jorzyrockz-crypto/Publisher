import React from 'react';
import { DRAWER_CARD, DRAWER_LABEL } from '../../constants/drawerStyles';

/** One labelled card: a heading, a surface, and an optional line of why underneath. */
export const DrawerCard: React.FC<{ title: string; children: React.ReactNode; hint?: string }> = ({
  title,
  children,
  hint,
}) => (
  <div className="space-y-1.5">
    <p className={DRAWER_LABEL}>{title}</p>
    <div className={DRAWER_CARD}>{children}</div>
    {hint && <p className="text-[10px] leading-snug text-[#9aa4af]">{hint}</p>}
  </div>
);
