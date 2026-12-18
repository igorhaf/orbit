'use client';

import { CardPluginSlot as CoreCardPluginSlot } from '@/plugins/card-layouts/CardSlot';
import type { CardSlotContribution, CardSlotProps } from '@/plugins/card-layouts/contract';
import { MarketplaceCardLink } from './marketplace-card-renderer';
import { RumoTaskActions } from './task-card-renderer';

const rumoRenderers: CardSlotContribution[] = [
  { slot: 'rumo.marketplace.listing', component: MarketplaceCardLink },
  { slot: 'rumo.task', component: RumoTaskActions },
];

type RumoCardPluginSlotProps = CardSlotProps & { slot: string; slots: string[] };

export function RumoCardPluginSlot(props: RumoCardPluginSlotProps) {
  return <CoreCardPluginSlot {...props} extensions={rumoRenderers} />;
}
