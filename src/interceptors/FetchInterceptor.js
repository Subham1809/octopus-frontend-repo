// src/interceptors/fetchInterceptor.js
import { logout } from '../utils/auth';

const originalFetch = window.fetch;

window.fetch = async (...args) => {
  try {
    const response = await originalFetch(...args);

    // GLOBAL AUTH HANDLING
    if (response.status === 401 || response.status === 403) {
      // save message to show on login
      localStorage.setItem(
        'globalErrorToast',
        'Your account has been deactivated. Please contact support.'
      );

      logout(); // clear storage
      window.location.href = '/'; // force redirect to Login
      return response; // stop further processing
    }

    return response;
  } catch (error) {
    console.error('Global fetch error:', error);
    throw error;
  }
};
