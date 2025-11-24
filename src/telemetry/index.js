import { ApplicationInsights } from '@microsoft/applicationinsights-web';

// Initialize Application Insights
export const appInsights = new ApplicationInsights({
  config: {
    connectionString: process.env.REACT_APP_APPINSIGHTS_CONN,
    enableAutoRouteTracking: true,
    disableFetchTracking: true,
    disableAjaxTracking: true,
    autoTrackPageVisitTime: false,
    enableCorsCorrelation: true,
  },
});
appInsights.loadAppInsights();

// Generate Correlation ID (if not received from API)
export const generateCorrelationId = () => {
  const random = crypto
    .getRandomValues(new Uint8Array(3)) // Generate 3 bytes for 6 hex chars
    .reduce((s, b) => s + b.toString(16).padStart(2, '0'), '');
  const now = new Date();
  return `${random}-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
};

export const logUIEvent = (message) => {
  appInsights.trackTrace({
    message,
    severityLevel: 1,
  });
};

export const logUIError = (message) => {
  appInsights.trackTrace({
    message,
    severityLevel: 3,
  });
};
// constants.js
export const CORRELATION_HEADER = 'x-correlation-id';
