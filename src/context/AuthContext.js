import React, { createContext, useState, useEffect } from 'react';
import axios from 'axios';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // При загрузке страницы проверяем, есть ли данные в localStorage
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    const id = localStorage.getItem('id');
    const firstName = localStorage.getItem('firstName');
    const groupId = localStorage.getItem('groupId');

    if (token && role && id && firstName) {
      setUser({
        id: parseInt(id),
        role,
        token,
        firstName,
        groupId: groupId ? parseInt(groupId) : null, // Парсим groupId, если он есть
      });
      setLoading(false);
    } else {
      // Если данных нет, очищаем localStorage и устанавливаем user в null
      localStorage.removeItem('token');
      localStorage.removeItem('role');
      localStorage.removeItem('id');
      localStorage.removeItem('firstName');
      localStorage.removeItem('groupId');
      setUser(null);
      setLoading(false);
    }
  }, []);

  const login = async (token, role, id, firstName) => {
    try {
        let profileEndpoint;

        // Определяем API для загрузки профиля в зависимости от роли
        if (role === 'Realtor') {
          profileEndpoint = `http://localhost:5000/api/Realtors/${id}`;
        } else if (role === 'Client') {
          profileEndpoint = `http://localhost:5000/api/Clients/${id}`;
        }  {
          throw new Error('Неверная роль пользователя');
        }
  
    } catch (err) {
      console.error('Error fetching user profile during login:', err);
      // Если не удалось загрузить профиль, всё равно устанавливаем user без groupId
      localStorage.setItem('token', token);
      localStorage.setItem('role', role);
      localStorage.setItem('id', id.toString());
      localStorage.setItem('firstName', firstName);
      localStorage.setItem('groupId', '');
      setUser({ id, role, token, firstName, groupId: null });
    }
  };

  const logout = () => {
    // Очищаем localStorage и user
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('id');
    localStorage.removeItem('firstName');
    localStorage.removeItem('groupId');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};