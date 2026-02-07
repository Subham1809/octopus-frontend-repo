import {
  logUIEvent,
  logUIError,
  generateCorrelationId,
} from '../../../../src/telemetry/index.js';
import { getValidAccessToken } from '../../../utils/auth.js';
import {
  CORRELATION_HEADER,
  NO_HISTORY_ERROR,
  CLICK_LOCK_MS,
  TITLE_MAX_LENGTH,
  EMPTY_FILTERS,
} from '../chatbot.constants.js';

/* ============================================
   FETCH SINGLE SESSION MESSAGES
============================================ */

export async function fetchSessionMessages(sessionId) {
  let correlationId = generateCorrelationId();
  const userData = JSON.parse(localStorage.getItem('user') || '{}');
  const email = userData?.username;
  const backendToken = await getValidAccessToken();

  const baseUrl = process.env.REACT_APP_API_BASE_URL;

  try {
    logUIEvent(
      `${correlationId} | ${email} | FE | fetching session messages | /api/chat/view-chat-by-session/${sessionId}`
    );

    if (!backendToken || !baseUrl) {
      throw new Error('missing config');
    }

    const res = await fetch(
      `${baseUrl}/api/chat/view-chat-by-session/${encodeURIComponent(
        sessionId
      )}`,
      {
        headers: {
          Authorization: `Bearer ${backendToken}`,
          'Content-Type': 'application/json',
          [CORRELATION_HEADER]: correlationId,
        },
      }
    );

    correlationId = res.headers.get(CORRELATION_HEADER) || correlationId;

    if (!res.ok) {
      throw new Error(`failed with status ${res.status}`);
    }

    const data = await res.json();

    logUIEvent(
      `${correlationId} | ${email} | FE | success fetching session messages`
    );

    return data?.data?.chats || null;
  } catch (error) {
    logUIError(
      `${correlationId} | ${email} | FE | error fetching session messages | ${error.message}`
    );
    return null;
  }
}

/* ============================================
   VALIDATION + FETCH SESSIONS
============================================ */

export function validateUserConfig(userData, baseUrl) {
  const userId = userData?.id; // <-- use id
  const backendToken = userData?.backendToken;

  if (!backendToken || !userId || !baseUrl) {
    throw new Error(NO_HISTORY_ERROR);
  }

  return { userId, backendToken };
}

export async function fetchUserSessions(userId, backendToken, baseUrl) {
  let correlationId = generateCorrelationId();

  logUIEvent(`${correlationId} | ${userId} | FE | fetching chat sessions`);

  const res = await fetch(
    `${baseUrl}/api/chat/${encodeURIComponent(userId)}/view-chat`,
    {
      headers: {
        Authorization: `Bearer ${backendToken}`,
        'Content-Type': 'application/json',
        [CORRELATION_HEADER]: correlationId,
      },
    }
  );

  correlationId = res.headers.get(CORRELATION_HEADER) || correlationId;

  if (!res.ok) {
    logUIError(
      `${correlationId} | ${userId} | FE | error fetching chat sessions | status ${res.status}`
    );
    throw new Error(NO_HISTORY_ERROR);
  }

  logUIEvent(
    `${correlationId} | ${userId} | FE | success fetching chat sessions`
  );

  return res.json();
}

/* ============================================
   SESSION TRANSFORMERS
============================================ */

export function parseSession(id, messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return {
      id,
      title: `Session ${id}`,
      messagesCount: 0,
      lastTs: 0,
      filter: {},
      fullMessages: [],
    };
  }

  const lastChat = messages.at(-1);
  const sessionFilter = lastChat?.FILTER || {};

  const firstUserMsg = messages.find(
    (m) => m?.ROLE?.toLowerCase() === 'user' && m?.QUERY_TEXT
  );

  const raw =
    firstUserMsg?.QUERY_TEXT || messages[0]?.QUERY_TEXT || 'Untitled chat';
  const trimmed = raw.trim();
  const title =
    trimmed.length > TITLE_MAX_LENGTH
      ? `${trimmed.slice(0, TITLE_MAX_LENGTH)}…`
      : trimmed;

  const lastTs = Math.max(0, ...messages.map((m) => Number(m?._ts || 0)));

  return {
    id,
    title,
    messagesCount: messages.length,
    lastTs,
    filter: sessionFilter,
    fullMessages: messages,
  };
}

export function transformSessions(sessionsObj) {
  if (!sessionsObj || Object.keys(sessionsObj).length === 0) {
    return [];
  }

  const arr = Object.entries(sessionsObj).map(([id, msgs]) =>
    parseSession(id, msgs)
  );

  arr.sort((a, b) => b.lastTs - a.lastTs);

  return arr;
}

/* ============================================
   FILTER NORMALIZER
============================================ */

export function normalizeFilterFromHistory(filter) {
  if (!filter || typeof filter !== 'object') {
    return { ...EMPTY_FILTERS };
  }

  const bu = filter.BU || {};
  const businessUnit = bu?.name?.trim() || '';
  const businessUnitId = bu?.id?.trim() || '';

  const fleet = filter.Fleet?.trim() || '';
  const vessel = filter.Vessel?.trim() || '';
  const docType = filter.DocumentFolderType?.trim() || '';

  const fleetPath = fleet;
  const vesselPath = fleet && vessel ? `${fleet}/${vessel}` : '';
  const docPath =
    fleet && vessel && docType ? `${fleet}/${vessel}/${docType}` : '';

  const fullPath = docPath || vesselPath || fleetPath || '';

  return {
    businessUnit,
    businessUnitId,
    fleet,
    fleetPath,
    vessel,
    vesselPath,
    documentType: docType,
    documentTypePath: docPath,
    fullPath,
  };
}

/* ============================================
   CLICK / HYDRATE HELPERS
============================================ */

export function shouldSkipClick(lockRef) {
  if (lockRef.current) {
    return true;
  }

  lockRef.current = true;

  setTimeout(() => {
    lockRef.current = false;
  }, CLICK_LOCK_MS);

  return false;
}

export async function hydrateMessages(session, newList) {
  const source =
    Array.isArray(newList) && newList.length > 0
      ? newList
      : session.fullMessages;

  return source.map((m) => ({
    ...m,

    //  preserve original data
    loadedFromHistory: true,

    //  add derived timestamps (DO NOT overwrite existing fields)
    __userTime: m?.QUERY_TIME || '',
    __botTime: m?.RESPONSE_TIME || '',
  }));
}

export function applySessionFilters(session, setActiveFilters) {
  const raw = session.filter;

  if (raw && Object.values(raw).some(Boolean)) {
    setActiveFilters(normalizeFilterFromHistory(raw));
    return;
  }

  setActiveFilters({ ...EMPTY_FILTERS });
}

export function handleSessionClick({
  session,
  clickLockRef,
  setCurrentSessionId,
  setActiveFilters,
  setSessionLiveMessages,
  setChatResetKey,
  setSessionLoading,
}) {
  if (shouldSkipClick(clickLockRef)) {
    return;
  }

  setSessionLoading(true);

  // clear live buffers (already fixed)
  setSessionLiveMessages({});
  setChatResetKey((k) => k + 1);

  setCurrentSessionId(session.id);
  applySessionFilters(session, setActiveFilters);

  setSessionLiveMessages({});

  // optional UI reset (already in your code)
  setChatResetKey((k) => k + 1);

  setCurrentSessionId(session.id);
  applySessionFilters(session, setActiveFilters);
}

/* ============================================
   DELETE HELPERS
============================================ */

export async function deleteSessionRequest(
  sessionToDelete,
  backendToken,
  baseUrl,
  email
) {
  let correlationId = generateCorrelationId();

  logUIEvent(`${correlationId} | ${email} | FE | deleting chat session`);

  const res = await fetch(
    `${baseUrl}/api/chat/session/${encodeURIComponent(sessionToDelete.id)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${backendToken}`,
        'Content-Type': 'application/json',
        [CORRELATION_HEADER]: correlationId,
      },
    }
  );

  correlationId = res.headers.get(CORRELATION_HEADER) || correlationId;

  if (!res.ok && res.status !== 204) {
    const text = await res.text();
    logUIError(`${correlationId} | ${email} | FE | delete error | ${text}`);
    throw new Error(text || 'Delete failed');
  }

  logUIEvent(`${correlationId} | ${email} | FE | delete success`);
}

function removeSessionFromUI(sessionToDelete, setLocal, setParent) {
  setLocal((prev) => prev.filter((s) => s.id !== sessionToDelete.id));
  setParent((prev) => prev.filter((s) => s.id !== sessionToDelete.id));
}

function resetIfDeletedWasActive({
  sessionToDelete,
  currentSessionId,
  setActiveFilters,
  setCurrentSessionId,
  startNewChat,
}) {
  if (sessionToDelete.id !== currentSessionId) {
    return;
  }

  // 1. Reset current session and clear messages
  setCurrentSessionId(null, []);

  // 2. Start a new chat (this creates a fresh session)
  startNewChat();

  // 3. Hard-reset filters AFTER new chat starts
  setTimeout(() => {
    setActiveFilters({ ...EMPTY_FILTERS });
  }, 0);
}

export function getUserDeleteConfig() {
  const userData = JSON.parse(localStorage.getItem('user') || '{}');
  return {
    userId: userData?.id,
    backendToken: userData?.backendToken,
    baseUrl: process.env.REACT_APP_API_BASE_URL,
  };
}

export function onDeleteSuccess({
  sessionToDelete,
  currentSessionId,
  setLocal,
  setParent,
  setActiveFilters,
  setCurrentSessionId,
  startNewChat,
}) {
  removeSessionFromUI(sessionToDelete, setLocal, setParent);

  resetIfDeletedWasActive({
    sessionToDelete,
    currentSessionId,
    setActiveFilters,
    setCurrentSessionId,
    startNewChat,
  });
}

export async function confirmDelete(params) {
  const {
    sessionToDelete,
    currentSessionId,
    setLocal,
    setChatSessions,
    setActiveFilters,
    setCurrentSessionId,
    startNewChat,
    setIsDeleteModalOpen,
    setSessionToDelete,
    showToast,
  } = params;

  if (!sessionToDelete) {
    return;
  }

  try {
    const { email, backendToken, baseUrl } = getUserDeleteConfig();

    await deleteSessionRequest(sessionToDelete, backendToken, baseUrl, email);

    onDeleteSuccess({
      sessionToDelete,
      currentSessionId,
      setLocal,
      setParent: setChatSessions,
      setActiveFilters,
      setCurrentSessionId,
      startNewChat,
    });

    showToast('Chat deleted successfully.', 'success');
  } catch (error) {
    logUIError(
      `${generateCorrelationId()} | FE | delete session exception | ${error.message}`
    );
    showToast('Unable to delete chat session.', 'error');
  } finally {
    setIsDeleteModalOpen(false);
    setSessionToDelete(null);
  }
}
