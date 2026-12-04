import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppStore } from '@/store/useAppStore';
import { UserRole } from '@/types';

interface ProtectedRouteProps {
  allowedRole: UserRole;
  requireVerifiedStudent?: boolean;
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRole,
  requireVerifiedStudent = false,
  children,
}) => {
  const location = useLocation();
  const activeRole = useAppStore((s) => s.activeRole);
  const currentStudentId = useAppStore((s) => s.currentStudentId);
  const students = useAppStore((s) => s.students);

  if (activeRole !== allowedRole) {
    return <Navigate to="/auth" state={{ from: location.pathname, targetRole: allowedRole }} replace />;
  }

  if (allowedRole === 'student' && requireVerifiedStudent) {
    const student = students.find((s) => s.id === currentStudentId);
    if (!student || student.verificationStatus !== 'verified') {
      return <Navigate to="/student/verification" state={{ from: location.pathname }} replace />;
    }
  }

  return <>{children}</>;
};
