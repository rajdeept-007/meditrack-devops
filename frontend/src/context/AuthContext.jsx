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

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data);
      localStorage.setItem('meditrack_user', JSON.stringify(res.data));
      return res.data;
    } catch (err) {
      return null;
    }
  }, []);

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

  const register = async ({ full_name, email, password, role = 'viewer' }) => {
    const res = await api.post('/auth/register', {
      full_name,
      name: full_name,
      email,
      password,
      role,
    });
    const { access_token, refresh_token } = res.data;
    localStorage.setItem('meditrack_access_token', access_token);
    localStorage.setItem('meditrack_refresh_token', refresh_token);

    const meRes = await api.get('/auth/me');
    setUser(meRes.data);
    localStorage.setItem('meditrack_user', JSON.stringify(meRes.data));
    return meRes.data;
  };

  const updateUserState = useCallback((updatedUser) => {
    if (!updatedUser) return;
    setUser(updatedUser);
    localStorage.setItem('meditrack_user', JSON.stringify(updatedUser));
  }, []);

  const hasRole = (allowedRoles) => {
    if (!user || !user.role) return false;
    return allowedRoles.includes(user.role);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshUser,
        updateUserState,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
