import React, { useState, useEffect, useRef } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import AuthScreen from './components/AuthScreen';
import Dashboard from './components/Dashboard';
import Workspace from './components/Workspace';
import { api } from './utils/api';
import { Loader, Terminal } from 'lucide-react';

// ProtectedRoute Guard Component
function ProtectedRoute({ user, loading, children }) {
  if (loading) return null;
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();
  const hasCheckedAuth = useRef(false);

  // Auto sign-in if token exists
  useEffect(() => {
    const checkAuth = async () => {
      if (hasCheckedAuth.current) return;
      hasCheckedAuth.current = true;

      const token = localStorage.getItem('workspace_token');
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const currentUser = await api.getMe();
        setUser(currentUser);
      } catch (err) {
        console.error('Session check failed:', err);
        localStorage.removeItem('workspace_token');
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  const handleAuthSuccess = (authenticatedUser) => {
    setUser(authenticatedUser);
    const params = new URLSearchParams(window.location.search);
    const inviteProject = params.get('inviteProject');
    if (inviteProject) {
      navigate(`/workspace/${inviteProject}`, { replace: true });
    } else {
      navigate('/dashboard', { replace: true });
    }
  };

  const handleLogout = () => {
    api.logout();
    setUser(null);
    navigate('/login', { replace: true });
  };

  if (loading) {
    return (
      <div className="min-h-screen w-screen bg-[#070913] flex flex-col items-center justify-center gap-4 text-slate-500 font-sans">
        <div className="p-3 bg-gradient-to-tr from-violet-600/20 to-indigo-600/20 rounded-2xl border border-violet-500/10 animate-pulse">
          <Terminal className="w-8 h-8 text-violet-400" />
        </div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest font-bold text-slate-650">
          <Loader className="w-4 h-4 animate-spin text-violet-500" />
          <span>Synchronizing environment...</span>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      {/* Auth Routes */}
      <Route 
        path="/login" 
        element={
          user ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <AuthScreen mode="login" onAuthSuccess={handleAuthSuccess} />
          )
        } 
      />
      <Route 
        path="/signup" 
        element={
          user ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <AuthScreen mode="signup" onAuthSuccess={handleAuthSuccess} />
          )
        } 
      />

      {/* Protected Routes */}
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute user={user} loading={loading}>
            <Dashboard user={user} onLogout={handleLogout} />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/workspace/:projectId" 
        element={
          <ProtectedRoute user={user} loading={loading}>
            <Workspace user={user} />
          </ProtectedRoute>
        } 
      />

      {/* Fallback Redirects */}
      <Route 
        path="*" 
        element={<Navigate to={user ? "/dashboard" : "/login"} replace />} 
      />
    </Routes>
  );
}
