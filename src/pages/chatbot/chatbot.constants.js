/* ============================================================
   GLOBAL CHATBOT CONSTANTS (USED ACROSS ALL CHAT COMPONENTS)
   ============================================================ */

/* ------------------------------------------------------------
   TELEMETRY / HEADERS
------------------------------------------------------------ */
export const CORRELATION_HEADER = 'x-correlation-id';

/* ------------------------------------------------------------
   CHAT WINDOW CONSTANTS
------------------------------------------------------------ */

// ChatWindow.constants.js

export const TEMP_SESSION_ID = 'TEMP';
export const TEMP_SESSION_TITLE = 'Temporary Chat';

// export const EMPTY_FILTERS = Object.freeze({
//   businessUnit: '',
//   fleet: '',
//   vessel: '',
//   documentType: '',
// });

// Used for untitled sessions (history)
export const UNTITLED_SESSION_TITLE = 'Untitled chat';

/* ------------------------------------------------------------
   FILTER SECTION CONSTANTS
------------------------------------------------------------ */
export const FLEET_API_PATH = '/api/business-units/folders/';

/* ------------------------------------------------------------
   HISTORY SIDEBAR CONSTANTS
------------------------------------------------------------ */
export const EMPTY_FILTERS = Object.freeze({
  businessUnit: '',
  businessUnitId: '',
  fleet: '',
  fleetPath: '',
  vessel: '',
  vesselPath: '',
  documentType: '',
  documentTypePath: '',
  fullPath: '',
});

export const NO_HISTORY_ERROR = 'NO_HISTORY';

export const CLICK_LOCK_MS = 600;
export const TITLE_MAX_LENGTH = 60;

/* ------------------------------------------------------------
   CHAT AREA / TEMP DOC API
------------------------------------------------------------ */
const BASE_URL = process.env.REACT_APP_BOT_APP_API_BASE_URL;
const NGROK_URL = process.env.REACT_APP_NGROK_BOT_BASE_URL;

export const TEMP_DOC_API =
  (BASE_URL && `${BASE_URL}/api/tempDoc`) ||
  (NGROK_URL && `${NGROK_URL}/api/tempDoc`);

export const BOT_TOKEN_API =
  (BASE_URL && `${BASE_URL}/api/getDirectLineToken`) ||
  (NGROK_URL && `${NGROK_URL}/api/getDirectLineToken`);

export const DELETE_TEMP_DOC_API =
  (BASE_URL && `${BASE_URL}/api/deleteTempDoc`) ||
  (NGROK_URL && `${NGROK_URL}/api/deleteTempDoc`);

export const DL_TOKEN_PATH = '/api/getDirectLineToken';

/*   EXPORT FILTER GUARD HERE */
export const filterGuard = { skip: false };
