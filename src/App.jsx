import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import Auth from './pages/Auth.jsx';
import Account from './pages/Account.jsx';
import NotFound from './pages/NotFound.jsx';
import { publicRoutes, protectedRoutes } from './routes.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {publicRoutes}
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/register" element={<Auth mode="register" />} />
        <Route element={<RequireAuth />}>
          <Route path="/account" element={<Account />} />
          {protectedRoutes}
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
