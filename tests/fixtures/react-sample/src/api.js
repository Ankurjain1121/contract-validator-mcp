/**
 * @file api.js
 * @description Sample React API service file for testing the FrontendParser
 */

import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:4000/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

// Simple GET request
export const getUsers = async () => {
  return await axios.get('/users');
};

// GET with query parameters
export const searchUsers = async (query, page = 1) => {
  return await api.get('/users/search', {
    params: { q: query, page, limit: 10 }
  });
};

// GET with path parameter
export const getUserById = async (userId) => {
  return await axios.get(`/users/${userId}`);
};

// POST with request body
export const createUser = async (userData) => {
  return await api.post('/users', {
    name: userData.name,
    email: userData.email,
    password: userData.password
  });
};

// PUT with path param and body
export const updateUser = async (userId, updates) => {
  return await axios.put(`/users/${userId}`, {
    name: updates.name,
    email: updates.email
  });
};

// DELETE request
export const deleteUser = async (userId) => {
  return await api.delete(`/users/${userId}`);
};

// PATCH request
export const updateUserSettings = async (userId, settings) => {
  return await axios.patch(`/users/${userId}/settings`, {
    theme: settings.theme,
    notifications: settings.notifications
  });
};

// Using axios config object
export const login = async (credentials) => {
  return await axios({
    method: 'POST',
    url: '/auth/login',
    data: {
      username: credentials.username,
      password: credentials.password
    }
  });
};

// Using fetch API
export const fetchUserProfile = async (userId) => {
  const response = await fetch(`/api/users/${userId}/profile`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    }
  });
  return await response.json();
};

// POST with fetch
export const createPost = async (postData) => {
  const response = await fetch('/api/posts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      title: postData.title,
      content: postData.content,
      tags: postData.tags
    })
  });
  return await response.json();
};

// Complex nested path with multiple params
export const getProjectDetails = async (orgId, projectId) => {
  return await api.get(`/organizations/${orgId}/projects/${projectId}`, {
    params: { include: 'members,settings' }
  });
};

// PUT with axios config
export const uploadFile = async (fileData) => {
  return await axios({
    method: 'PUT',
    url: '/files/upload',
    data: {
      filename: fileData.name,
      size: fileData.size,
      content: fileData.content
    }
  });
};
