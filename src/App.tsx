import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/shared/ProtectedRoute";

import { LandingPage } from "@/pages/LandingPage";
import { LoginPage } from "@/pages/LoginPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { ResetPasswordPage } from "@/pages/ResetPasswordPage";
import { CitizenDashboard } from "@/pages/CitizenDashboard";
import { EmergencySosPage } from "@/pages/EmergencySosPage";
import { ReportIncidentPage } from "@/pages/ReportIncidentPage";
import { VerificationDashboardPage } from "@/pages/VerificationDashboardPage";
import { ReportDetailPage } from "@/pages/ReportDetailPage";
import { LiveDisasterMapPage } from "@/pages/LiveDisasterMapPage";
import { ShelterManagementPage } from "@/pages/ShelterManagementPage";
import { HospitalManagementPage } from "@/pages/HospitalManagementPage";
import { RescueTeamPage } from "@/pages/RescueTeamPage";
import { AiIntelligencePage } from "@/pages/AiIntelligencePage";
import { ResourceManagementPage } from "@/pages/ResourceManagementPage";
import { AdminDashboardPage } from "@/pages/AdminDashboardPage";
import { AnalyticsReportsPage } from "@/pages/AnalyticsReportsPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { NotificationsPage } from "@/pages/NotificationsPage";
import { AboutPage } from "@/pages/AboutPage";

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              <Route path="/citizen" element={<CitizenDashboard />} />
              <Route path="/map" element={<LiveDisasterMapPage />} />
              <Route path="/verification" element={<VerificationDashboardPage />} />
              <Route path="/verification/:id" element={<ReportDetailPage />} />
              <Route path="/shelters" element={<ShelterManagementPage />} />
              <Route path="/hospitals" element={<HospitalManagementPage />} />
              <Route path="/rescue-teams" element={<RescueTeamPage />} />
              <Route path="/ai-intelligence" element={<AiIntelligencePage />} />
              <Route path="/resources" element={<ResourceManagementPage />} />
              <Route path="/analytics" element={<AnalyticsReportsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/about" element={<AboutPage />} />

              <Route
                path="/sos"
                element={
                  <ProtectedRoute>
                    <EmergencySosPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/report-incident"
                element={
                  <ProtectedRoute>
                    <ReportIncidentPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={["government_authority", "super_admin"]}>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
