import { AssetStatus } from '@matelio/database';

export const ASSET_TRANSITIONS: Record<AssetStatus, AssetStatus[]> = {
  PENDING_RECEPTION: ['AVAILABLE', 'ARCHIVED'],
  AVAILABLE: [
    'IN_MAINTENANCE',
    'IN_REPAIR',
    'OUT_OF_SERVICE',
    'LOST',
    'STOLEN',
    'DECOMMISSIONED',
    'ARCHIVED',
  ],
  ASSIGNED: ['AVAILABLE', 'IN_MAINTENANCE', 'OUT_OF_SERVICE'],
  ON_LOAN: ['AVAILABLE', 'LOST', 'STOLEN'],
  IN_MAINTENANCE: ['AVAILABLE', 'OUT_OF_SERVICE', 'DECOMMISSIONED'],
  IN_REPAIR: ['AVAILABLE', 'OUT_OF_SERVICE', 'DECOMMISSIONED'],
  OUT_OF_SERVICE: ['AVAILABLE', 'DECOMMISSIONED'],
  LOST: ['AVAILABLE', 'DECOMMISSIONED'],
  STOLEN: ['AVAILABLE', 'DECOMMISSIONED'],
  DECOMMISSIONED: ['AVAILABLE'],
  ARCHIVED: [],
};

export function canTransition(from: AssetStatus, to: AssetStatus): boolean {
  return ASSET_TRANSITIONS[from].includes(to);
}

export function allowedTargets(from: AssetStatus): AssetStatus[] {
  return ASSET_TRANSITIONS[from];
}
