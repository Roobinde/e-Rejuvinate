// Phase 0 Security Specification Verification Suite for firestore.rules
// Verifies the "Dirty Dozen" adversarial payloads against the Eight Pillars in firestore.rules.

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Admin Role Escalation',
    operation: 'create',
    path: '/users/attacker_uid',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', displayName: 'Attacker', role: 'platform_admin', locale: 'en-US' },
  },
  {
    id: 2,
    name: 'Ghost Field Injection on Individual',
    operation: 'create',
    path: '/individuals/ind_ghost',
    expected: 'PERMISSION_DENIED',
    payload: { individualId: 'ind_ghost', ownerUid: 'attacker_uid', isVerified: true },
  },
  {
    id: 3,
    name: 'Unverified Email Admin Spoof',
    operation: 'get',
    path: '/users/victim_uid/private/info',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Path Variable ID Poisoning (>128 chars or invalid chars)',
    operation: 'create',
    path: '/individuals/invalid$id_with_special_chars',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-Tenant PII Read',
    operation: 'get',
    path: '/users/other_uid/private/info',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Orphaned Biometric Reading Without Parent Individual',
    operation: 'create',
    path: '/individuals/missing_parent/readings/r1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Foreign Parent Reading Injection',
    operation: 'create',
    path: '/individuals/victim_ind/readings/r_forged',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Unfiltered Collection Scrape on Individuals',
    operation: 'list',
    path: '/individuals',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client-Forged Timestamp Backdating',
    operation: 'create',
    path: '/individuals/ind_1/dietLogs/d_backdated',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 10,
    name: 'Immutable ownerUid Swap on Update',
    operation: 'update',
    path: '/individuals/ind_1',
    expected: 'PERMISSION_DENIED',
    payload: { ownerUid: 'other_uid' },
  },
  {
    id: 11,
    name: 'Invalid Enum / Type Value Poisoning on Medicine Update',
    operation: 'update',
    path: '/individuals/ind_1/medicines/med_1',
    expected: 'PERMISSION_DENIED',
    payload: { todayStatus: 'invalid_enum_value' },
  },
  {
    id: 12,
    name: 'Unauthorized Write to /admins Registry',
    operation: 'create',
    path: '/admins/attacker_uid',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid' },
  },
];
