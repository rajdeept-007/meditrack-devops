import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearAuthData = useCallback(() => {
    localStorage.removeItem('meditrack_access_token');
    localStorage.removeItem('meditrack_refresh_token');
    localStorage.removeItem('meditrack_user');
    setUser(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // Ignore network errors on logout
    } finally {
      clearAuthData();
    }
  }, [clearAuthData]);

  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      const token = localStorage.getItem('meditrack_access_token');
      if (token) {
        try {
          const res = await api.get('/auth/me');
          if (isMounted) {
            setUser(res.data);
            localStorage.setItem('meditrack_user', JSON.stringify(res.data));
          }
        } catch (err) {
          console.error('Session expired or invalid:', err);
          if (isMounted) {
            clearAuthData();
          }
        }
      }
      if (isMounted) {
        setLoading(false);
      }
    };

    initAuth();

    return () => {
      isMounted = false;
    };
  }, [clearAuthData]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { access_token, refresh_token } = res.data;
    localStorage.setItem('meditrack_access_token', access_token);
    localStorage.setItem('meditrack_refresh_token', refresh_token);

    const meRes = await api.get('/auth/me');
    setUser(meRes.data);
    localStorage.setItem('meditrack_user', JSON.stringify(meRes.data));
    return meRes.data;
  };

  const hasRole = (allowedRoles) => {
    if (!user || !user.role) return false;
    return allowedRoles.includes(user.role);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
