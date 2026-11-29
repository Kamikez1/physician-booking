import { Route } from 'react-router-dom';
import Home from './pages/Home.jsx';
import ResourceDetail from './pages/ResourceDetail.jsx';
import MyBookings from './pages/MyBookings.jsx';
import AdminBookings from './pages/AdminBookings.jsx';

export const publicRoutes = (
  <>
    <Route path="/" element={<Home />} />
    <Route path="/resource/:id" element={<ResourceDetail />} />
  </>
);

export const protectedRoutes = (
  <>
    <Route path="/bookings" element={<MyBookings />} />
    <Route path="/admin" element={<AdminBookings />} />
  </>
);
