import { useState, useCallback } from 'react';
import api from '../api/client';

export function useReorders() {
  const [reorders, setReorders] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchReorders = useCallback(async (statusFilter = 'ALL') => {
    setLoading(true);
    setError(null);
    try {
      const params = statusFilter && statusFilter !== 'ALL' ? { status_filter: statusFilter } : {};
      const res = await api.get('/reorders/', { params });
      setReorders(res.data);
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to load reorder requests';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const createReorder = useCallback(async (payload) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/reorders/', payload);
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to create reorder request';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateReorderStatus = useCallback(async (id, payload) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.put(`/reorders/${id}`, payload);
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to update reorder status';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/reorders/history');
      setHistory(res.data);
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to load reorder history';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    reorders,
    history,
    loading,
    error,
    fetchReorders,
    createReorder,
    updateReorderStatus,
    fetchHistory
  };
}
