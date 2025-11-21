import { ApplicationInsights } from '@microsoft/applicationinsights-web';

// ----------------------------------------
// 1. Initialize App Insights
// ----------------------------------------
export const appInsights = new ApplicationInsights({
  config: {
    connectionString: process.env.REACT_APP_APPINSIGHTS_CONN,

    // Keep route tracking
    enableAutoRouteTracking: true,

    //  STOP noisy logs (Ajax + Fetch)
    disableFetchTracking: true,
    disableAjaxTracking: true,

    //  STOP auto page visit time spam
    autoTrackPageVisitTime: false,

    // Correlation for backend calls
    enableCorsCorrelation: true,
  },
});

appInsights.loadAppInsights();

// ----------------------------------------
// 2. Assign frontend cloud role
// ----------------------------------------
appInsights.addTelemetryInitializer((item) => {
  item.tags['ai.cloud.role'] = 'WebApp-Frontend';
});

// ----------------------------------------
// 3. Helpers
// ----------------------------------------
export const generateCorrelationId = () => {
  // short crypto-safe value (4 bytes → 8 hex chars)
  const random = crypto
    .getRandomValues(new Uint8Array(4))
    .reduce((s, b) => s + b.toString(16).padStart(2, '0'), '');

  // YYYYMMDD
  const now = new Date();
  const date =
    now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0');

  return `${random}-${date}`;
};

export const baseProps = (props = {}) => ({
  timestamp: new Date().toISOString(),
  environment: process.env.REACT_APP_ENVIRONMENT || 'prod',
  sourceChannel: 'WebApp',
  cloudRole: 'WebApp-Frontend',
  ...props,
});

// ----------------------------------------
// 4. Telemetry API Methods
// ----------------------------------------
export const logUIEvent = (actionName, props = {}) => {
  appInsights.trackEvent({
    name: actionName,
    properties: baseProps({
      actionName,
      ...props,
    }),
  });
};

export const logUIError = (error, props = {}) => {
  appInsights.trackException({
    exception: error,
    properties: baseProps({
      errorMessage: error.message,
      errorLocation: 'frontend',
      ...props,
    }),
  });
};

export const logUIMetric = (metricName, durationMs, props = {}) => {
  appInsights.trackMetric({
    name: metricName,
    average: durationMs,
    properties: baseProps(props),
  });
};
