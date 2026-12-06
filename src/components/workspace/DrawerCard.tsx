import React from 'react';
import { DRAWER_CARD, DRAWER_LABEL } from '../../constants/drawerStyles';

/**
 * One labelled card: a heading, a surface, and an optional line of why underneath.
 *
 * `id` makes the card addressable from outside the drawer — `revealDrawerCard` looks for `data-drawer-card`,
 * which is how a button on the canvas can answer "take me to the effects" without the drawer knowing who asked.
 * (`check:inspector-map` holds the attribute's spelling here and there to the same string.)
 */
export const DrawerCard: React.FC<{
  title: string;
  children: React.ReactNode;
  hint?: string;
  id?: string;
}> = ({ title, children, hint, id }) => (
  <div className="space-y-1.5" data-drawer-card={id}>
    <p className={DRAWER_LABEL}>{title}</p>
    <div className={DRAWER_CARD}>{children}</div>
    {hint && <p className="text-[10px] leading-snug text-[#9aa4af]">{hint}</p>}
  </div>
);
