/**
 * Re-export shim.
 *
 * Receipt factories live in `src/lib/defaults.ts` (pure, testable, no Dexie
 * import). This module only exists so older imports keep resolving.
 */
export * from '@/lib/defaults';
