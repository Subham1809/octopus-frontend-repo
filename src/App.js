import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import Navbar from './components/navbar/Navbar.jsx';
import Login from './pages/loginScreen/LoginScreen.jsx';
import Dashboard from './pages/dashboard/Dashboard.jsx';

import { isAuthenticated, getUser, logout } from './utils/auth.js';
import './App.css';

// Protected Route checks authentication and role access
function ProtectedRoute({ children, roles }) {
  const [authed, setAuthed] = useState(isAuthenticated()); // store auth state
  const user = getUser(); // get current user

  useEffect(() => {
    const handleLogout = () => setAuthed(false); // update state on logout event
    window.addEventListener('logout', handleLogout);
    return () => window.removeEventListener('logout', handleLogout);
  }, []);

  if (!authed) {
    return <Navigate replace to="/" />; // redirect unauthenticated users
  }
  if (roles && !roles.includes(user?.role)) {
    return <Navigate replace to="/chatwindow" />; // redirect unauthorized roles
  }

  return children;
}

ProtectedRoute.propTypes = {
  children: PropTypes.node.isRequired,
  roles: PropTypes.arrayOf(PropTypes.string),
};

// Public Route redirects authenticated users to main page
function PublicRoute({ children }) {
  if (isAuthenticated()) {
    return <Navigate replace to="/chatwindow" />;
  }
  return children;
}

PublicRoute.propTypes = {
  children: PropTypes.node.isRequired,
};

// App Component sets up routing and global auth checks
export default function App() {
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isAuthenticated()) {
        logout(); // auto logout if token expires
      }
    }, 60_000); // check every minute
    return () => clearInterval(interval);
  }, []);

  return (
    <Router>
      <Routes>
        <Route
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
          path="/"
        />
        <Route
          element={
            <ProtectedRoute>
              <div className="app-wrapper">
                <Navbar />
              </div>
            </ProtectedRoute>
          }
          path="/chatwindow"
        />
        
        <Route element={<Navigate replace to="/" />} path="*" />
      </Routes>

      <ToastContainer
        autoClose={3000}
        hideProgressBar={false}
        position="top-right"
      />
    </Router>
  );
}
