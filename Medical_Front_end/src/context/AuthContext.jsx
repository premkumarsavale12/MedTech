import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from '../utils/axios';
import toast from 'react-hot-toast';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      const token = localStorage.getItem('token');
      if (token) {
        try {
          const res = await axios.get('/auth/profile');
          setUser({
            ...res.data.user,
            tenantDatabaseName: res.data.tenantDatabaseName,
            activeBusinessId: res.data.activeBusinessId,
          });
        } catch (error) {
          localStorage.removeItem('token');
          setUser(null);
        }
      }
      setLoading(false);
    };

    fetchUser();
  }, []);

  const login = async (credentials) => {
    try {
      const res = await axios.post('/auth/login', credentials);
      localStorage.setItem('token', res.data.token);
      setUser({
        ...res.data.user,
        tenantDatabaseName: res.data.tenantDatabaseName,
        activeBusinessId: res.data.activeBusinessId,
      });
      toast.success(res.message);
      return res.data.user;
    } catch (error) {
      // Error is handled by axios interceptor
      return false;
    }
  };

  const switchBusiness = async (businessId) => {
    try {
      const res = await axios.post('/business/select', { businessId });
      localStorage.setItem('token', res.data.token);
      setUser({
        ...res.data.user,
        tenantDatabaseName: res.data.tenantDatabaseName,
        activeBusinessId: res.data.activeBusinessId,
      });
      toast.success(res.message);
      return res.data.business;
    } catch (error) {
      return null;
    }
  };

  const deleteBusiness = async (businessId) => {
    try {
      const res = await axios.delete(`/business/${businessId}`);
      localStorage.setItem('token', res.data.token);
      setUser({
        ...res.data.user,
        tenantDatabaseName: res.data.tenantDatabaseName,
        activeBusinessId: res.data.activeBusinessId,
      });
      toast.success(res.message);
      return true;
    } catch (error) {
      return false;
    }
  };

  const logout = async () => {
    try {
      await axios.post('/auth/logout');
    } catch (error) {
      console.log('Logout error', error);
    } finally {
      localStorage.removeItem('token');
      setUser(null);
      toast.success('Logged out successfully');
    }
  };

  const changePassword = async (data) => {
    try {
      const res = await axios.post('/auth/change-password', data);
      toast.success(res.message);
      return true;
    } catch (error) {
      return false;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, changePassword, switchBusiness, deleteBusiness }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};