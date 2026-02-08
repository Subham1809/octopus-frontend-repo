// src/interceptors/fetchInterceptor.js
import { logout } from '../utils/auth';

const originalFetch = globalThis.fetch;

const SAFE_ENDPOINTS = [
  '/api/auth/login',
  '/oauth2',
  '/token',
  'login.microsoftonline.com',
];

globalThis.fetch = async (...args) => {
  try {
    const response = await originalFetch(...args);
    const requestUrl = args[0];

    // Allow MSAL and login calls without triggering forced logout
    if (SAFE_ENDPOINTS.some((endpoint) => requestUrl.includes(endpoint))) {
      return response;
    }

    if (response.status === 401 || response.status === 403) {
      localStorage.setItem(
        'globalErrorToast',
        'Your session has expired or you are unauthorized.'
      );

      logout();
      globalThis.location.href = '/';
      return response;
    }

    return response;
  } catch (error) {
    console.error('Global fetch error:', error);
    throw error;
  }
};
