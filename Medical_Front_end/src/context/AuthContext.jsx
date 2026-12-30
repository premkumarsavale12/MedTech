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
        } catch {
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
    } catch {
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
    } catch {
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
    } catch {
      return false;
    }
  };

  const logout = async () => {
    try {
      await axios.post('/auth/logout');
      toast.success('Logged out successfully');
    } catch (error) {
      if (error.response?.status !== 401) {
        toast.error('Could not confirm logout with the server. A copied token may remain valid until the server confirms revocation.');
      }
    } finally {
      localStorage.removeItem('token');
      setUser(null);
    }
  };

  const changePassword = async (data) => {
    try {
      const res = await axios.post('/auth/change-password', data);
      toast.success(res.message);
      return true;
    } catch {
      return false;
    }
  };

  const updateProfile = async (data) => {
    try {
      const res = await axios.put('/auth/profile', data);
      setUser((prev) => ({ ...prev, ...res.data.user }));
      toast.success(res.message || 'Profile updated');
      return true;
    } catch {
      return false;
    }
  };

  const registerUser = async (data) => {
    try {
      const res = await axios.post('/auth/register', data);
      toast.success(res.message || 'Registration successful');
      return res.data;
    } catch {
      return null;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, changePassword, updateProfile, registerUser, switchBusiness, deleteBusiness }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};