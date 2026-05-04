import api from './axios.js';

export const getOrders      = (params) => api.get('/evaluation-orders', { params }).then(r => r.data);
export const getKanban      = ()        => api.get('/evaluation-orders/kanban').then(r => r.data);
export const getOrderStats  = ()        => api.get('/evaluation-orders/stats').then(r => r.data);
export const getOrder       = (id)      => api.get(`/evaluation-orders/${id}`).then(r => r.data);
export const createOrder    = (data)    => api.post('/evaluation-orders', data).then(r => r.data);
export const updateOrder    = (id, data) => api.patch(`/evaluation-orders/${id}`, data).then(r => r.data);
export const addStatusUpdate = (id, data) => api.post(`/evaluation-orders/${id}/status-update`, data).then(r => r.data);
