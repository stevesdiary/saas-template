import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
});

export const uploadFile = async (file: File) => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post('/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  return response.data;
};

export const fetchAnalysis = async () => {
  const response = await api.get('/analysis');
  return response.data;
};

export const fetchTransactions = async () => {
  const response = await api.get('/transactions');
  return response.data;
};

export const clearAllData = async () => {
  const response = await api.delete('/transactions');
  return response.data;
};