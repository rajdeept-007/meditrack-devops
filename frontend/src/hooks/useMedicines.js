import { useState, useCallback } from 'react';
import api from '../api/client';

export function useMedicines() {
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchMedicines = useCallback(async (params = {}) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/medicines/', { params });
      setMedicines(res.data);
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to load medicines';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const getMedicine = useCallback(async (id) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/medicines/${id}`);
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to load medicine details';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const createMedicine = useCallback(async (payload) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/medicines/', payload);
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to create medicine';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateMedicine = useCallback(async (id, payload) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.put(`/medicines/${id}`, payload);
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to update medicine';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const deactivateMedicine = useCallback(async (id) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.delete(`/medicines/${id}`);
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to deactivate medicine';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const openfdaLookup = useCallback(async (query) => {
    const res = await api.get('/medicines/openfda/lookup', { params: { query } });
    return res.data;
  }, []);

  return {
    medicines,
    loading,
    error,
    fetchMedicines,
    getMedicine,
    createMedicine,
    updateMedicine,
    deactivateMedicine,
    openfdaLookup
  };
}
