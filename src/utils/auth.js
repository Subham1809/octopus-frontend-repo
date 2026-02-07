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
  if (!user?.token) {
    return false;
  }

  try {
    const { exp } = jwtDecode(user.token);
    const now = Math.floor(Date.now() / 1000);
    if (exp && exp < now) {
      logout();
      return false;
    }
    return true;
  } catch {
    logout();
    return false;
  }
};

// Helper: returns true if token is expired or will expire soon
export const isTokenExpiredOrExpiringSoon = (token) => {
  if (!token) {
    return true;
  }

  try {
    const decoded = jwtDecode(token);
    const exp = decoded.exp; // this is in seconds (Unix timestamp)

    if (!exp) {
      return true;
    }

    const now = Date.now() / 1000; // current time in seconds
    const expiresIn = exp - now; // seconds left
    console.log('expiresIn', expiresIn);
    // Consider it "expiring soon" if less than 60–120 seconds remain
    const EXPIRY_THRESHOLD = 90; // seconds — adjust to your liking (60–300)

    return expiresIn <= EXPIRY_THRESHOLD;
  } catch (error) {
    console.warn('Invalid token format', error);
    return true; // treat invalid token as expired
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
    globalThis.dispatchEvent(new Event('logout'));
  } catch (error) {
    console.error('Logout error:', error); // log any error during logout
  }
};

// auth.js
export const getValidAccessToken = async () => {
  const user = JSON.parse(localStorage.getItem('user'));
  let token = user?.backendToken;
  if (!token) {
    return null;
  }

  // Check if expired or almost expired
  if (isTokenExpiredOrExpiringSoon(token)) {
    const refreshToken = user?.refreshToken;

    if (!refreshToken) {
      logout();
      return null;
    }

    try {
      const response = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/auth/refresh`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ refreshToken }),
        }
      );

      if (!response.ok) {
        console.warn('Refresh token failed', response.status);
        logout();
        return null;
      }

      const data = await response.json();

      // Save new tokens
      setAuthToken(data.token);
      localStorage.setItem('refreshToken', data.refreshToken || refreshToken);

      // Also update user object if you store token there
      const user = getUser();
      if (user) {
        user.token = data.token;
        user.refreshToken = data.refreshToken || user.refreshToken;
        localStorage.setItem('user', JSON.stringify(user));
      }

      token = data.token;
    } catch (error) {
      console.error('Refresh failed', error);
      logout();
      return null;
    }
  }

  return token;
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
