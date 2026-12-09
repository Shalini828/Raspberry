import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppStore } from '@/store/useAppStore';
import { isApiMode } from '@/services/apiClient';
import { UserRole } from '@/types';
import { canStudentShop } from '@/utils/studentVerification';

interface ProtectedRouteProps {
  allowedRole: UserRole | UserRole[];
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

  const isAllowed = Array.isArray(allowedRole)
    ? activeRole !== null && allowedRole.includes(activeRole)
    : activeRole === allowedRole;
  if (!isAllowed) {
    const targetRole = Array.isArray(allowedRole) ? allowedRole[0] : allowedRole;
    return <Navigate to="/auth" state={{ from: location.pathname, targetRole }} replace />;
  }

  if (requireVerifiedStudent) {
    const student = students.find((s) => s.id === currentStudentId);
    const verifiedForShopping = canStudentShop(
      student?.verificationStatus,
      student?.verificationMethod,
      isApiMode()
    );
    if (!verifiedForShopping) {
      return <Navigate to="/student/verification" state={{ from: location.pathname }} replace />;
    }
  }

  return <>{children}</>;
};
