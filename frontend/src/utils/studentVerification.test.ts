import { describe, expect, it } from 'vitest';
import { canStudentShop, getVerificationPresentation } from './studentVerification';

describe('student verification presentation and access', () => {
  it.each([
    ['pending', null, 'Pending', 'warning'],
    ['under_review', 'id_card', 'Under review', 'warning'],
    ['rejected', 'id_card', 'Rejected', 'danger'],
    ['expired', 'id_card', 'Expired', 'warning'],
    ['verified', 'institutional_email', 'Verified by email', 'warning'],
    ['verified', 'id_card', 'Verified', 'success'],
  ] as const)('presents %s (%s) distinctly', (status, method, label, variant) => {
    expect(getVerificationPresentation(status, method)).toMatchObject({ label, variant });
  });

  it('does not grant API shopping access for email-only verification', () => {
    expect(canStudentShop('verified', 'institutional_email', true)).toBe(false);
    expect(canStudentShop('verified', 'id_card', true)).toBe(true);
    expect(canStudentShop('pending', null, true)).toBe(false);
  });

  it('preserves the demo verified-student gate', () => {
    expect(canStudentShop('verified', null, false)).toBe(true);
  });
});
