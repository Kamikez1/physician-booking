import { request } from './api.js';

export const getResources = () => request('/resources');
export const getAvailability = (id, date) => request(`/resources/${id}/availability?date=${encodeURIComponent(date)}`);
export const getBookingConfig = () => request('/config');
export const getMyBookings = () => request('/bookings');
export const createBookings = (payload) => request('/bookings', { method: 'POST', body: payload });
export const cancelBooking = (id) => request(`/bookings/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
export const getAllBookings = () => request('/admin/bookings');
