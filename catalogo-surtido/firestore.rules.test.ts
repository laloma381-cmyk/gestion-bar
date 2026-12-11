// Security Rules Test Specification covering the Dirty Dozen payloads
// Verified against DRAFT_firestore.rules and firestore.rules

export interface AdversarialCase {
  id: number;
  name: string;
  collection: 'products' | 'categories';
  operation: 'create' | 'update' | 'delete' | 'list';
  auth: { uid: string; email_verified: boolean } | null;
  docId: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 1,
    name: 'Unauthenticated product create',
    collection: 'products',
    operation: 'create',
    auth: null,
    docId: 'prod_1',
    payload: { name: 'Agua Mineral', category: 'Aguas', formatLabel: '500 ml' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email product create',
    collection: 'products',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: false },
    docId: 'prod_2',
    payload: { ownerId: 'user_a', name: 'Refresco', category: 'Refrescos' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Identity spoofing ownerId mismatch',
    collection: 'products',
    operation: 'create',
    auth: { uid: 'attacker_uid', email_verified: true },
    docId: 'prod_3',
    payload: { ownerId: 'victim_uid', name: 'Cerveza', category: 'Cervezas' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection',
    collection: 'products',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    docId: 'prod_4',
    payload: { ownerId: 'user_a', name: 'Zumo', category: 'Zumos', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Missing format/volume fields',
    collection: 'products',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    docId: 'prod_5',
    payload: { ownerId: 'user_a', name: 'Sin Formato', category: 'Aguas' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Empty category string',
    collection: 'products',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    docId: 'prod_6',
    payload: { ownerId: 'user_a', name: 'Cola', category: '', volumeAmount: 33, volumeUnit: 'cl', formatLabel: '33 cl' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Invalid volumeUnit enum',
    collection: 'products',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    docId: 'prod_7',
    payload: { ownerId: 'user_a', name: 'Cola', category: 'Refrescos', volumeAmount: 1, volumeUnit: 'oz', formatLabel: '1 oz' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Negative volumeAmount and stock',
    collection: 'products',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    docId: 'prod_8',
    payload: { ownerId: 'user_a', name: 'Agua', category: 'Aguas', volumeAmount: -500, volumeUnit: 'ml', formatLabel: '-500 ml', stock: -2 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized path document ID poisoning',
    collection: 'products',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    docId: 'a'.repeat(200),
    payload: { ownerId: 'user_a', name: 'Agua', category: 'Aguas' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Forged client timestamp',
    collection: 'products',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    docId: 'prod_10',
    payload: { ownerId: 'user_a', name: 'Agua', category: 'Aguas', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Cross-user update attempt',
    collection: 'products',
    operation: 'update',
    auth: { uid: 'attacker_uid', email_verified: true },
    docId: 'victim_prod_1',
    payload: { stock: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Immutable ownerId modification on update',
    collection: 'categories',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    docId: 'cat_1',
    payload: { ownerId: 'user_b', name: 'Refrescos' },
    expected: 'PERMISSION_DENIED',
  },
];
