// Import logging levels from MSAL for debug purposes
import { LogLevel } from '@azure/msal-browser';

/**
 * Define redirect URI for authentication callbacks
 * Falls back to localhost during development
 */
const redirectUri =
  process.env.REACT_APP_REDIRECT_URI || 'http://localhost:3000/';

// MSAL configuration for authentication
export const msalConfig = {
  auth: {
    clientId: process.env.REACT_APP_AZURE_CLIENT_ID, // Azure app client ID
    authority: `https://login.microsoftonline.com/${
      process.env.REACT_APP_AZURE_TENANT_ID || 'common'
    }`, // Tenant or common authority
    redirectUri, // Redirect URI after login/logout
  },
  cache: {
    cacheLocation: 'sessionStorage', // tokens cleared when tab closed
    storeAuthStateInCookie: false, // no cookies used for auth state
  },
  system: {
    loggerOptions: {
      // Log MSAL events only in development and skip PII
      loggerCallback: (level, message, containsPii) => {
        if (containsPii) {
          return;
        }
      },
      logLevel: LogLevel.Info, // log info level events
      piiLoggingEnabled: false, // do not log personally identifiable info
    },
  },
};

/**
 * Login request configuration for acquiring tokens
 * Only include scopes necessary for your app
 * In your case, only access token, id token, and avatar are required
 */
export const loginRequest = {
  scopes: [
    'openid', // request ID token
    'profile', // request basic profile including avatar
    'User.Read', // minimal Graph scope to fetch profile photo
    // Files.Read.All and Files.ReadWrite.All can be removed if not needed
  ],
};
