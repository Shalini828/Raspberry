import { describe, expect, it } from 'vitest';
import { INITIAL_STUDENTS, UNIVERSITIES } from '@/data/mockData';
import { authService } from './authService';

describe('demo registration', () => {
  it('rejects a hostel that does not belong to the selected university', () => {
    const result = authService.registerStudent({
      name: 'Test Student', email: 'test@gbu.ac.in', password: 'secure123',
      universityId: 'gbu', hostelId: 'unknown-hostel', studentRollNo: '24/ABC/001',
    }, INITIAL_STUDENTS, UNIVERSITIES);
    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('INVALID_CAMPUS_SELECTION');
  });
});
