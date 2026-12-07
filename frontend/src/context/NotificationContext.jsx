import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import client from '../api/client';
import { useAuth } from './AuthContext';

const NotificationContext = createContext();

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [activeAlerts, setActiveAlerts] = useState([]);
  const [activeAlertsCount, setActiveAlertsCount] = useState(0);
  const [pendingReorders, setPendingReorders] = useState([]);
  const [pendingReordersCount, setPendingReordersCount] = useState(0);

  const refreshBadgeCounts = useCallback(async () => {
    if (!user) return;
    try {
      const [alertsRes, reordersRes] = await Promise.all([
        client.get('/alerts/'),
        client.get('/reorders/'),
      ]);

      const active = (alertsRes.data || []).filter((a) => a.is_active === true);
      setActiveAlerts(active);
      setActiveAlertsCount(active.length);

      const pending = (reordersRes.data || [])
        .filter((r) => r.status === 'pending')
        .sort((a, b) => {
          const aZero = (a.current_stock ?? 0) === 0 ? 0 : 1;
          const bZero = (b.current_stock ?? 0) === 0 ? 0 : 1;
          if (aZero !== bZero) return aZero - bZero;
          return new Date(b.created_at) - new Date(a.created_at);
        });
      setPendingReorders(pending);
      setPendingReordersCount(pending.length);
      return {
        activeAlertsCount: active.length,
        pendingReordersCount: pending.length,
        pendingReorders: pending,
      };
    } catch (err) {
      // Silently catch polling or transient errors
    }
  }, [user]);

  const decrementAlertCount = useCallback((alertId) => {
    if (alertId) {
      setActiveAlerts((prev) => prev.filter((a) => a.id !== alertId));
    }
    setActiveAlertsCount((prev) => Math.max(0, prev - 1));
  }, []);

  const acknowledgeAlertFromPopover = useCallback(
    async (alertId) => {
      setActiveAlerts((prev) => prev.filter((a) => a.id !== alertId));
      setActiveAlertsCount((prev) => Math.max(0, prev - 1));
      try {
        await client.put(`/alerts/${alertId}/acknowledge`);
        await refreshBadgeCounts();
      } catch (err) {
        await refreshBadgeCounts();
        throw err;
      }
    },
    [refreshBadgeCounts]
  );

  useEffect(() => {
    if (!user) {
      setActiveAlerts([]);
      setActiveAlertsCount(0);
      setPendingReorders([]);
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
        activeAlerts,
        activeAlertsCount,
        pendingReorders,
        pendingReordersCount,
        refreshBadgeCounts,
        decrementAlertCount,
        acknowledgeAlertFromPopover,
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
