import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import client from '../api/client';
import { useAuth } from './AuthContext';

const NotificationContext = createContext();

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [activeAlertsCount, setActiveAlertsCount] = useState(0);
  const [pendingReordersCount, setPendingReordersCount] = useState(0);

  const refreshBadgeCounts = useCallback(async () => {
    if (!user) return;
    try {
      const [alertsRes, reordersRes] = await Promise.all([
        client.get('/alerts/'),
        client.get('/reorders/'),
      ]);

      // Only count active alerts
      const activeAlerts = (alertsRes.data || []).filter((a) => a.is_active === true);
      setActiveAlertsCount(activeAlerts.length);

      // Only count pending reorders requiring clinical review
      const pendingReorders = (reordersRes.data || []).filter((r) => r.status === 'pending');
      setPendingReordersCount(pendingReorders.length);
      return { activeAlertsCount: activeAlerts.length, pendingReordersCount: pendingReorders.length };
    } catch (err) {
      // Silently catch polling or transient errors
    }
  }, [user]);

  const decrementAlertCount = useCallback(() => {
    setActiveAlertsCount((prev) => Math.max(0, prev - 1));
  }, []);

  useEffect(() => {
    if (!user) {
      setActiveAlertsCount(0);
      setPendingReordersCount(0);
      return;
    }

    refreshBadgeCounts();
    const interval = setInterval(refreshBadgeCounts, 25000);
    return () => clearInterval(interval);
  }, [user, refreshBadgeCounts]);

  return (
    <NotificationContext.Provider
      value={{
        activeAlertsCount,
        pendingReordersCount,
        refreshBadgeCounts,
        decrementAlertCount,
        setActiveAlertsCount,
        setPendingReordersCount,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}
