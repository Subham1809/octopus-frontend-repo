import { jwtDecode } from 'jwt-decode';

/**
 * -------------------------------
 * AUTH STORAGE HELPERS
 * -------------------------------
 * Handles user authentication, JWT token, and local/session storage
 */

// -------------------------------
// TOKEN MANAGEMENT
// get the authentication token from local storage
export const getAuthToken = () => localStorage.getItem('authToken');

// save the authentication token in local storage
export const setAuthToken = (token) =>
  token && localStorage.setItem('authToken', token);

// remove the authentication token from local storage
export const removeAuthToken = () => localStorage.removeItem('authToken');

// -------------------------------
// USER MANAGEMENT
// save user object in local storage
export const setUser = (user) =>
  user && localStorage.setItem('user', JSON.stringify(user));

// get user object from local storage and parse it
export const getUser = () => {
  try {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
};

// remove user object from local storage
export const removeUser = () => localStorage.removeItem('user');

// -------------------------------
// AUTH CHECK
// check if the user is authenticated based on token existence and expiry
export const isAuthenticated = () => {
  const user = getUser();
  if (!user || !user.token) {
    return false;
  }

  try {
    const { exp } = jwtDecode(user.token); // decode token to get expiry
    const now = Math.floor(Date.now() / 1000); // get current time in seconds
    if (exp && exp < now) {
      logout(); // automatically log out if token is expired
      return false;
    }
    return true;
  } catch {
    logout(); // log out if token is invalid
    return false;
  }
};

// -------------------------------
// LOGOUT
// clear user data and tokens from storage and notify other tabs
export const logout = () => {
  try {
    removeUser(); // remove user from local storage
    removeAuthToken(); // remove token from local storage
    sessionStorage.clear(); // clear session storage

    // mark session as explicitly logged out
    sessionStorage.setItem('explicitLogout', 'true');

    // dispatch a logout event for other tabs to handle
    window.dispatchEvent(new Event('logout'));
  } catch (error) {
    console.error('Logout error:', error); // log any error during logout
  }
};

// clear the explicit logout flag after redirecting to login
export const clearExplicitLogout = () => {
  sessionStorage.removeItem('explicitLogout');
};

// check if user explicitly logged out in current session
export const hasExplicitLogout = () => {
  return sessionStorage.getItem('explicitLogout') === 'true';
};

// -------------------------------
// SAVE AUTH
// save both token and user object in local storage
export const saveAuth = (token, user) => {
  setAuthToken(token);
  setUser(user);
};
