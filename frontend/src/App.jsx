import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ScopeProvider } from './context/ScopeContext.jsx';
import AppLayout from './components/layout/AppLayout.jsx';
import LandingPage from './pages/LandingPage.jsx';
import ExplodeLandingPage from './pages/ExplodeLandingPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import IntakePage from './pages/IntakePage.jsx';
import QuestionsPage from './pages/QuestionsPage.jsx';
import GapRadarPage from './pages/GapRadarPage.jsx';
import DeliverablesPage from './pages/DeliverablesPage.jsx';
import IntegrationsPage from './pages/IntegrationsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

export function AppRoutes() {
  return (
    <ScopeProvider>
      <Routes>
        <Route path="/" element={<ExplodeLandingPage />} />
        <Route path="/explode" element={<ExplodeLandingPage />} />
        <Route path="/classic" element={<LandingPage />} />
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/intake" element={<IntakePage />} />
          <Route path="/questions" element={<QuestionsPage />} />
          <Route path="/gap-radar" element={<GapRadarPage />} />
          <Route path="/deliverables" element={<DeliverablesPage />} />
          <Route path="/integrations" element={<IntegrationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ScopeProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
