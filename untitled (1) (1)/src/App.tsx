import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/AdminLayout';
import { AuthProvider } from './context/AuthContext';
import { AdminDashboard } from './pages/AdminDashboard';
import {
  AnnouncementsPage,
  DepartmentsPage,
  QueryHistoryPage,
  SettingsPage,
  StudentsPage,
} from './pages/AdminSubPages';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AssistantPage } from './pages/AssistantPage';
import { DocumentExplorerPage } from './pages/DocumentExplorerPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { LandingPage } from './pages/LandingPage';
import { UnansweredPage } from './pages/UnansweredPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="students" element={<StudentsPage />} />
            <Route path="departments" element={<DepartmentsPage />} />
            <Route path="documents" element={<DocumentsPage />} />
            <Route path="explorer" element={<DocumentExplorerPage />} />
            <Route path="announcements" element={<AnnouncementsPage />} />
            <Route path="queries" element={<QueryHistoryPage />} />
            <Route path="unanswered" element={<UnansweredPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
