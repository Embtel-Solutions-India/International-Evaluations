import api from './axios.js';

export const getAllThreads = (params = {}) =>
  api.get('/email-threads', { params }).then(r => r.data);

export const getThreadsByOrder = (orderId) =>
  api.get(`/email-threads/order/${orderId}`).then(r => r.data);

export const getThreadsByEmail = (clientEmail) =>
  api.get(`/email-threads/by-email/${encodeURIComponent(clientEmail)}`).then(r => r.data);

export const sendToClient = (payload) =>
  api.post('/email-threads/send', payload).then(r => r.data);

export const logInboundReply = (payload) =>
  api.post('/email-threads/log-reply', payload).then(r => r.data);
