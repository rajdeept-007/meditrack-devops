import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { NotificationProvider } from './context/NotificationContext';

import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Medicines from './pages/Medicines';
import MedicineDetail from './pages/MedicineDetail';
import StockManagement from './pages/StockManagement';
import Alerts from './pages/Alerts';
import Reorders from './pages/Reorders';
import Analytics from './pages/Analytics';
import Users from './pages/Users';

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, hasRole } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#F4F7FA] dark:bg-[#09090B]">
        <div className="flex flex-col items-center space-y-3 p-6 rounded-2xl bg-white/70 dark:bg-[#16161B]/70 backdrop-blur-xl border border-white/80 dark:border-white/[0.08] shadow-lg">
          <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm font-medium text-slate-600 dark:text-zinc-400">Authenticating session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !hasRole(allowedRoles)) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6">
        <div className="w-16 h-16 bg-rose-100/80 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200/60 dark:border-rose-500/20 backdrop-blur-md rounded-2xl flex items-center justify-center mb-4 shadow-sm">
          <span className="text-2xl font-bold">403</span>
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100">Access Denied</h2>
        <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-md mt-2">
          Your account role (<span className="font-semibold text-slate-700 dark:text-zinc-300">{user.role}</span>) does not have authorization to view this module.
        </p>
      </div>
    );
  }

  return children;
}

function MainLayout() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="h-screen overflow-hidden flex flex-col font-sans text-slate-900 dark:text-zinc-100 bg-[#F4F7FA] dark:bg-[#09090B] transition-colors duration-200">
      <Navbar 
        onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)} 
        isMobileMenuOpen={isMobileMenuOpen} 
      />
      <div className="flex-1 flex overflow-hidden relative">
        <Sidebar 
          isMobileOpen={isMobileMenuOpen} 
          onCloseMobile={() => setIsMobileMenuOpen(false)} 
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto animate-fade-in">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/medicines" element={<Medicines />} />
              <Route path="/medicines/:id" element={<MedicineDetail />} />
              <Route path="/stock" element={<StockManagement />} />
              <Route path="/alerts" element={<Alerts />} />
              <Route path="/reorders" element={<Reorders />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route 
                path="/users" 
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <Users />
                  </ProtectedRoute>
                } 
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <NotificationProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route
                path="/*"
                element={
                  <ProtectedRoute>
                    <MainLayout />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </NotificationProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
