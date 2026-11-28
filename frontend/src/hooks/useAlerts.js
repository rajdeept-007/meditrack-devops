import { useState, useCallback } from 'react';
import api from '../api/client';

export function useAlerts() {
  const [activeAlerts, setActiveAlerts] = useState([]);
  const [historyAlerts, setHistoryAlerts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [actRes, histRes] = await Promise.all([
        api.get('/alerts/'),
        api.get('/alerts/history')
      ]);
      const active = (actRes.data || []).filter((a) => a.is_active === true);
      setActiveAlerts(active);
      setHistoryAlerts(histRes.data || []);
      return { active, history: histRes.data || [] };
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to load clinical alerts';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const acknowledgeAlert = useCallback(async (id) => {
    setError(null);
    try {
      // Optimistically remove from active list
      setActiveAlerts((prev) => prev.filter((a) => a.id !== id));
      const res = await api.put(`/alerts/${id}/acknowledge`);
      setHistoryAlerts((prev) => [
        { ...res.data, is_active: false },
        ...prev.filter((a) => a.id !== id)
      ]);
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to acknowledge alert';
      setError(msg);
      throw err;
    }
  }, []);

  return {
    activeAlerts,
    historyAlerts,
    loading,
    error,
    fetchAlerts,
    acknowledgeAlert
  };
}
