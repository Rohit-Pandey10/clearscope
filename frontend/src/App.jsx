import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { HistoryProvider } from './context/HistoryContext.jsx';
import { ScopeProvider } from './context/ScopeContext.jsx';
import ExplodeLandingPage from './pages/ExplodeLandingPage.jsx';

const AuthPage = lazy(() => import('./pages/AuthPage.jsx'));
const HistoryPage = lazy(() => import('./pages/HistoryPage.jsx'));

export function AppRoutes() {
  return (
    <AuthProvider>
      <HistoryProvider>
        <ScopeProvider>
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<ExplodeLandingPage />} />
              <Route path="/explode" element={<ExplodeLandingPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/history/:ideaId" element={<HistoryPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ScopeProvider>
      </HistoryProvider>
    </AuthProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
