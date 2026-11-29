import { describe, expect, it } from 'vitest';
import { AssetStatus } from '@matelio/database';
import { ASSET_TRANSITIONS, allowedTargets, canTransition } from './status-transitions';

const TABLE: Record<AssetStatus, AssetStatus[]> = {
  PENDING_RECEPTION: ['AVAILABLE', 'ARCHIVED'],
  AVAILABLE: ['IN_MAINTENANCE', 'IN_REPAIR', 'OUT_OF_SERVICE', 'LOST', 'STOLEN', 'DECOMMISSIONED', 'ARCHIVED'],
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

describe('status transitions', () => {
  it.each(Object.entries(TABLE) as [AssetStatus, AssetStatus[]][])(
    'allows exactly the declared targets from %s',
    (from, targets) => {
      expect(ASSET_TRANSITIONS[from]).toEqual(targets);
      for (const to of targets) {
        expect(canTransition(from, to)).toBe(true);
      }
    },
  );

  it.each([
    ['AVAILABLE', 'ASSIGNED'],
    ['AVAILABLE', 'ON_LOAN'],
    ['ARCHIVED', 'AVAILABLE'],
    ['PENDING_RECEPTION', 'ASSIGNED'],
    ['DECOMMISSIONED', 'IN_MAINTENANCE'],
  ] as [AssetStatus, AssetStatus][])('forbids %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  it('allows explicit recommissioning from DECOMMISSIONED to AVAILABLE', () => {
    expect(canTransition('DECOMMISSIONED', 'AVAILABLE')).toBe(true);
  });

  it('covers every status in the table', () => {
    for (const status of Object.values(AssetStatus)) {
      expect(ASSET_TRANSITIONS[status]).toBeDefined();
    }
  });

  it('allowedTargets returns the declared list', () => {
    expect(allowedTargets('OUT_OF_SERVICE')).toEqual(['AVAILABLE', 'DECOMMISSIONED']);
    expect(allowedTargets('ARCHIVED')).toEqual([]);
  });
});
