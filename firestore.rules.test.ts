/**
 * Dirty Dozen Adversarial Security Test Specification for com-navithya Firestore Rules.
 * Verifies every malicious payload returns PERMISSION_DENIED under Phase 0/Phase 5 audit.
 */

export interface DirtyDozenCase {
  id: string;
  pillar: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: {
    uid: string | null;
    email?: string;
    emailVerified?: boolean;
  };
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 'DD-01-identity-spoof-student-create',
    pillar: 'Pillar 2 - Identity Integrity',
    collectionPath: '/students/99901',
    operation: 'create',
    actor: { uid: 'uid_attacker', email: 'attacker@example.com', emailVerified: true },
    payload: { refNo: '99901', ownerUid: 'uid_victim', subscriptionStatus: 'none' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02-self-approve-create',
    pillar: 'Pillar 4 - Prevent Self-Assigned Privileges',
    collectionPath: '/students/99902',
    operation: 'create',
    actor: { uid: 'uid_attacker', email: 'attacker@example.com', emailVerified: true },
    payload: { refNo: '99902', ownerUid: 'uid_attacker', subscriptionStatus: 'approved' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03-self-approve-update',
    pillar: 'Pillar 4 - Action-Based Update Tiering',
    collectionPath: '/students/11573',
    operation: 'update',
    actor: { uid: 'uid_student', email: 'student@example.com', emailVerified: true },
    payload: { subscriptionStatus: 'approved' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04-shadow-ghost-field',
    pillar: 'Pillar 2 - Strict Key Allowlisting',
    collectionPath: '/students/11573',
    operation: 'update',
    actor: { uid: 'uid_student', email: 'student@example.com', emailVerified: true },
    payload: { freeScore: 100, isAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05-unverified-admin-email-spoof',
    pillar: 'Phase 5 - Email Verification Gate',
    collectionPath: '/payments/PAY-1',
    operation: 'update',
    actor: { uid: 'uid_spoof', email: 'snavithya@gmail.com', emailVerified: false },
    payload: { status: 'approved' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06-pii-cross-tenant-get',
    pillar: 'Pillar 6 - PII Isolation',
    collectionPath: '/students/11573',
    operation: 'get',
    actor: { uid: 'uid_stranger', email: 'stranger@example.com', emailVerified: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07-unscoped-list-scrape',
    pillar: 'Pillar 8 - Secure List Queries',
    collectionPath: '/students',
    operation: 'list',
    actor: { uid: 'uid_stranger', email: 'stranger@example.com', emailVerified: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08-hijacked-payment-student-ref',
    pillar: 'Pillar 11 - Relational Existence & Ownership',
    collectionPath: '/payments/PAY-HIJACK',
    operation: 'create',
    actor: { uid: 'uid_attacker', email: 'attacker@example.com', emailVerified: true },
    payload: { id: 'PAY-HIJACK', studentRef: '11573', ownerUid: 'uid_attacker', status: 'pending' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09-payment-terminal-state-bypass',
    pillar: 'Pillar 6 - Terminal State Locking',
    collectionPath: '/payments/PAY-REJECTED',
    operation: 'update',
    actor: { uid: 'uid_student', email: 'student@example.com', emailVerified: true },
    payload: { status: 'approved' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10-id-poisoning-invalid-chars',
    pillar: 'Pillar 3 - ID Poisoning Guard',
    collectionPath: '/students/invalid$id.with.spaces',
    operation: 'create',
    actor: { uid: 'uid_attacker', email: 'attacker@example.com', emailVerified: true },
    payload: { refNo: 'invalid$id.with.spaces', ownerUid: 'uid_attacker' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11-array-type-poisoning',
    pillar: 'Pillar 5 - Total Array Guarding',
    collectionPath: '/students/11573',
    operation: 'update',
    actor: { uid: 'uid_student', email: 'student@example.com', emailVerified: true },
    payload: { seenIds: [999, { nested: true }] },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12-timestamp-forgery-immutable-field',
    pillar: 'Pillar 12 & 13 - Temporal Integrity & Immortal Fields',
    collectionPath: '/students/11573',
    operation: 'update',
    actor: { uid: 'uid_student', email: 'student@example.com', emailVerified: true },
    payload: { refNo: 'OTHER-REF', createdAt: '1999-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
