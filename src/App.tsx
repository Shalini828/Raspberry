import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StudentLayout } from '@/layouts/StudentLayout';
import { AttendantLayout } from '@/layouts/AttendantLayout';
import { AdminLayout } from '@/layouts/AdminLayout';
import { ProtectedRoute } from '@/routes/ProtectedRoute';

import { LandingPage } from '@/pages/LandingPage';
import { AuthPage } from '@/pages/auth/AuthPage';
import { VerificationPage } from '@/pages/auth/VerificationPage';

import { StudentHomePage } from '@/pages/student/StudentHomePage';
import { QrScannerPage } from '@/pages/student/QrScannerPage';
import { PantryCataloguePage } from '@/pages/student/PantryCataloguePage';
import { CartPage } from '@/pages/student/CartPage';
import { CheckoutPage } from '@/pages/student/CheckoutPage';
import { OrderReceiptPage } from '@/pages/student/OrderReceiptPage';
import { OrderHistoryPage } from '@/pages/student/OrderHistoryPage';
import { StudentProfilePage } from '@/pages/student/StudentProfilePage';

import { AttendantOverviewPage } from '@/pages/attendant/AttendantOverviewPage';
import { AttendantScanPage } from '@/pages/attendant/AttendantScanPage';
import { AttendantHistoryPage } from '@/pages/attendant/AttendantHistoryPage';

import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminAnalyticsPage } from '@/pages/admin/AdminAnalyticsPage';
import { AdminProductsPage } from '@/pages/admin/AdminProductsPage';
import { AdminInventoryPage } from '@/pages/admin/AdminInventoryPage';
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage';
import { AdminPantriesPage } from '@/pages/admin/AdminPantriesPage';
import { AdminOffersPage } from '@/pages/admin/AdminOffersPage';
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthPage />} />

        {/* Student Experience */}
        <Route
          path="/student"
          element={
            <ProtectedRoute allowedRole="student">
              <StudentLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/student/home" replace />} />
          <Route path="verification" element={<VerificationPage />} />
          <Route path="profile" element={<StudentProfilePage />} />

          {/* Verified-student gated shopping routes */}
          <Route
            path="home"
            element={
              <ProtectedRoute allowedRole="student" requireVerifiedStudent>
                <StudentHomePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="scan"
            element={
              <ProtectedRoute allowedRole="student" requireVerifiedStudent>
                <QrScannerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="pantry"
            element={
              <ProtectedRoute allowedRole="student" requireVerifiedStudent>
                <PantryCataloguePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="cart"
            element={
              <ProtectedRoute allowedRole="student" requireVerifiedStudent>
                <CartPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="checkout"
            element={
              <ProtectedRoute allowedRole="student" requireVerifiedStudent>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="orders"
            element={
              <ProtectedRoute allowedRole="student" requireVerifiedStudent>
                <OrderHistoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="orders/:orderId"
            element={
              <ProtectedRoute allowedRole="student" requireVerifiedStudent>
                <OrderReceiptPage />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* Attendant Experience */}
        <Route
          path="/attendant"
          element={
            <ProtectedRoute allowedRole="attendant">
              <AttendantLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/attendant/overview" replace />} />
          <Route path="overview" element={<AttendantOverviewPage />} />
          <Route path="scan" element={<AttendantScanPage />} />
          <Route path="history" element={<AttendantHistoryPage />} />
        </Route>

        {/* Admin & Pantry Manager Experience */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/admin/overview" replace />} />
          <Route path="overview" element={<AdminOverviewPage />} />
          <Route path="analytics" element={<AdminAnalyticsPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="inventory" element={<AdminInventoryPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="pantries" element={<AdminPantriesPage />} />
          <Route path="offers" element={<AdminOffersPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
