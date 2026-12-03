import { createContext, useState, useContext, useEffect, useCallback } from 'react';
import api from '../api/axios';
import userApi from '../api/userApi';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    const initialize = async () => {
      try {
        const token = localStorage.getItem('token');
        const storedUser = localStorage.getItem('user');
        if (!token || !storedUser) return;
        const previous = JSON.parse(storedUser);
        const { data: profile } = await userApi.getCurrentUser();
        let session = { ...previous, ...profile };
        if (previous.status === 'PENDING_VERIFICATION' && profile.status === 'ACTIVE') {
          const { data } = await api.post('/auth/complete-verification');
          session = data;
        }
        if (cancelled) return;
        localStorage.setItem('token', session.token);
        localStorage.setItem('user', JSON.stringify(session));
        api.defaults.headers.common.Authorization = `Bearer ${session.token}`;
        setUser(session);
      } catch (error) {
        if (!cancelled && (!error.response || [401, 403].includes(error.response.status))) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          delete api.defaults.headers.common.Authorization;
          setUser(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    initialize();
    return () => { cancelled = true; };
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data));
    api.defaults.headers.common.Authorization = `Bearer ${data.token}`;
    setUser(data);
    return data;
  };

  const register = async (userData) => {
    const { data } = await api.post('/auth/register', userData);
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data));
    api.defaults.headers.common.Authorization = `Bearer ${data.token}`;
    setUser(data);
    return data;
  };

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    delete api.defaults.headers.common['Authorization'];
    setUser(null);
  }, []);

  const completeVerification = useCallback(async () => {
    const { data } = await api.post('/auth/complete-verification');
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data));
    api.defaults.headers.common.Authorization = `Bearer ${data.token}`;
    setUser(data);
    return data;
  }, []);

  const updateUser = useCallback((updatedUserData) => {
    setUser((current) => {
      const updatedUser = { ...current, ...updatedUserData };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return updatedUser;
    });
  }, []);

  // Helper methods
  const isStudent = () => {
    return user?.role === 'STUDENT' || user?.role === 'TEAM_LEADER';
  };

  const isLecturer = () => {
    return user?.role === 'LECTURER';
  };

  const isAdmin = () => {
    return user?.role === 'ADMIN';
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      login, 
      register, 
      logout,
      completeVerification,
      updateUser,
      isStudent,
      isLecturer,
      isAdmin
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
