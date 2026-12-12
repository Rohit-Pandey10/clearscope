import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ScopeProvider } from './context/ScopeContext.jsx';
import ExplodeLandingPage from './pages/ExplodeLandingPage.jsx';
import AuthPage from './pages/AuthPage.jsx';

export function AppRoutes() {
  return (
    <AuthProvider>
      <ScopeProvider>
        <Routes>
          <Route path="/" element={<ExplodeLandingPage />} />
          <Route path="/explode" element={<ExplodeLandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ScopeProvider>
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
