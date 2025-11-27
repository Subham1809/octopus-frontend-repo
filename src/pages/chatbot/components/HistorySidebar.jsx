import PropTypes from 'prop-types';
import React, { useEffect, useState, useMemo, useRef } from 'react';
import { BiSolidSearchAlt2 } from 'react-icons/bi';
import { FaRegEdit, FaTrashAlt } from 'react-icons/fa';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import Modal from 'react-modal';
import './HistorySidebar.css';

import {
  logUIEvent,
  logUIError,
  generateCorrelationId,
} from '../../../../src/telemetry/index.js';

Modal.setAppElement('#root');

const HEADER_CORRELATION_ID = 'x-correlation-id';

/* ----------------------------------------------------
   LIFT fetchSessionById TO OUTER SCOPE (unicorn rule)
---------------------------------------------------- */
async function fetchSessionById(sessionId) {
  let correlationId = generateCorrelationId();
  const userData = JSON.parse(localStorage.getItem('user') || '{}');
  const email = userData?.username;
  const backendToken = userData.backendToken;
  const baseUrl = process.env.REACT_APP_API_BASE_URL;

  try {
    logUIEvent(
      `${correlationId} | ${email} | frontend | fetching session messages | /api/chat/view-chat-by-session/${sessionId}`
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
          [HEADER_CORRELATION_ID]: correlationId,
        },
      }
    );

    correlationId = res.headers.get(HEADER_CORRELATION_ID) || correlationId;

    if (!res.ok) {
      throw new Error(`failed with status ${res.status}`);
    }

    const data = await res.json();

    logUIEvent(
      `${correlationId} | ${email} | frontend | session messages fetched successfully | /api/chat/view-chat-by-session/${sessionId}`
    );

    return data?.data?.chats || null;
  } catch (error) {
    logUIError(
      `${correlationId} | ${email} | frontend | session messages fetch error | /api/chat/view-chat-by-session/${sessionId} | Error: ${error.message}`
    );
    return null;
  }
}

/* silence console (line 315 error) */
const __debug = () => {};

/* ============================================================
   HISTORY SIDEBAR HELPERS — SonarJS Safe, ESLint Clean
   ============================================================ */

function hs_validateUserConfig(userData, baseUrl) {
  const username = userData?.username;
  const backendToken = userData?.backendToken;

  if (!backendToken || !username || !baseUrl) {
    throw new Error('NO_HISTORY');
  }

  return { username, backendToken };
}

async function hs_fetchSessions(username, backendToken, baseUrl) {
  let correlationId = generateCorrelationId();

  logUIEvent(
    `${correlationId} | ${username} | frontend | fetching user all chat sessions | /api/chat/${username}/view-chat`
  );

  const res = await fetch(
    `${baseUrl}/api/chat/${encodeURIComponent(username)}/view-chat`,
    {
      headers: {
        Authorization: `Bearer ${backendToken}`,
        'Content-Type': 'application/json',
        [HEADER_CORRELATION_ID]: correlationId,
      },
    }
  );

  correlationId = res.headers.get(HEADER_CORRELATION_ID) || correlationId;

  if (!res.ok) {
    logUIError(
      `${correlationId} | ${username} | frontend | user all chat sessions fetch error | /api/chat/${username}/view-chat | status ${res.status}`
    );
    throw new Error('NO_HISTORY');
  }

  logUIEvent(
    `${correlationId} | ${username} | frontend | user all chat sessions fetch success | /api/chat/${username}/view-chat`
  );

  return res.json();
}

function hs_parseSession(id, messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return { id, title: `Session ${id}`, messagesCount: 0, lastTs: 0 };
  }

  // Always use the very last chat's filter (latest state of the session)
  const lastChat = messages.at(-1);
  const sessionFilter = lastChat?.FILTER || {};
  const firstUserMsg = messages.find(
    (m) => m?.ROLE?.toLowerCase() === 'user' && m?.QUERY_TEXT
  );

  const rawTitle =
    firstUserMsg?.QUERY_TEXT || messages[0]?.QUERY_TEXT || 'Untitled chat';

  const title =
    rawTitle.length > 60 ? `${rawTitle.slice(0, 60).trim()}…` : rawTitle;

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

function hs_transformSessions(sessionsObj) {
  if (!sessionsObj || Object.keys(sessionsObj).length === 0) {
    return [];
  }

  const sessions = Object.entries(sessionsObj).map(([id, messages]) =>
    hs_parseSession(id, messages)
  );

  sessions.sort((a, b) => b.lastTs - a.lastTs);

  return sessions;
}

/* ============================================================
   NEW: NORMALIZE HISTORY FILTER → activeFilters SHAPE
   ============================================================ */

export function hs_normalizeFilterFromHistory(historyFilter) {
  const empty = {
    businessUnit: '',
    businessUnitId: '',
    fleet: '',
    fleetPath: '',
    vessel: '',
    vesselPath: '',
    documentType: '',
    documentTypePath: '',
    fullPath: '',
  };

  if (!historyFilter || typeof historyFilter !== 'object') {
    return empty;
  }

  const bu = historyFilter.BU || {};

  const businessUnit = bu?.name?.trim() || '';
  const businessUnitId = bu?.id?.trim() || '';

  const fleet = historyFilter.Fleet?.trim() || '';
  const vessel = historyFilter.Vessel?.trim() || '';
  const documentType = historyFilter.DocumentFolderType?.trim() || '';

  // Compute paths only if upper levels exist
  const fleetPath = fleet;
  const vesselPath = fleet && vessel ? `${fleet}/${vessel}` : '';
  const documentTypePath =
    fleet && vessel && documentType ? `${fleet}/${vessel}/${documentType}` : '';

  const fullPath = documentTypePath || vesselPath || fleetPath || '';

  return {
    businessUnit,
    businessUnitId,
    fleet,
    fleetPath,
    vessel,
    vesselPath,
    documentType,
    documentTypePath,
    fullPath,
  };
}

/* ============================================================
   CLICK HANDLERS — SonarJS Safe, No Behavior Change
   ============================================================ */

function hs_shouldSkipClick(clickLockRef) {
  if (clickLockRef.current) {
    return true;
  }
  clickLockRef.current = true;
  setTimeout(() => {
    clickLockRef.current = false;
  }, 600);
  return false;
}

async function hs_hydrateMessages(session, newMessages) {
  if (Array.isArray(newMessages) && newMessages.length > 0) {
    return newMessages.map((m) => ({
      ...m,
      loadedFromHistory: true,
    }));
  }

  return session.fullMessages.map((m) => ({
    ...m,
    loadedFromHistory: true,
  }));
}

function hs_applySessionFilters(session, setActiveFilters) {
  const defaultFilters = {
    businessUnit: '',
    businessUnitId: '',
    fleet: '',
    fleetPath: '',
    vessel: '',
    vesselPath: '',
    documentType: '',
    documentTypePath: '',
    fullPath: '',
  };

  const rawFilter = session.filter;

  if (rawFilter && Object.values(rawFilter).some(Boolean)) {
    const normalized = hs_normalizeFilterFromHistory(rawFilter);
    setActiveFilters(normalized);
    try {
      // localStorage.setItem('activeFilters', JSON.stringify(normalized));
    } catch {
      /* ignore */
    }
    return;
  }

  setActiveFilters(defaultFilters);
  try {
    localStorage.removeItem('activeFilters');
  } catch {
    /* ignore */
  }
}

async function hs_handleSessionClick({
  session,
  clickLockRef,
  setCurrentSessionId,
  setActiveFilters,
}) {
  if (hs_shouldSkipClick(clickLockRef)) {
    __debug();
    return;
  }

  const newMessages = await fetchSessionById(session.id);
  const hydrated = await hs_hydrateMessages(session, newMessages);

  setCurrentSessionId(session.id, hydrated);

  hs_applySessionFilters(session, setActiveFilters);
}

export default function HistorySidebar({
  isOpen = true,
  toggleSidebar = () => {},
  startNewChat = () => {},
  setCurrentSessionId = () => {},
  currentSessionId = null,
  setActiveFilters = () => {},
  chatSessions = [],
  setChatSessions = () => {},
  exitTemporaryMode = () => {}, //   FIX
}) {
  const [localChatSessions, setChatSessionsLocal] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const clickLockRef = useRef(false);

  /* ----------------------------------------------------
     FETCH ALL SESSIONS — refactored for low complexity
  ---------------------------------------------------- */
  useEffect(() => {
    const fetchChatSessions = async () => {
      try {
        setLoading(true);
        setLoadError('');

        const userData = JSON.parse(localStorage.getItem('user') || '{}');
        const baseUrl = process.env.REACT_APP_API_BASE_URL;

        const { username, backendToken } = hs_validateUserConfig(
          userData,
          baseUrl
        );

        const data = await hs_fetchSessions(username, backendToken, baseUrl);
        const sessionsObj = data?.sessions || {};
        const sessions = hs_transformSessions(sessionsObj);

        if (sessions.length === 0) {
          setChatSessionsLocal([]);
          setChatSessions([]);
          setLoadError('NO_HISTORY');
          return;
        }

        setChatSessionsLocal(sessions);
        setChatSessions(sessions);
      } catch {
        setLoadError('NO_HISTORY');
        setChatSessionsLocal([]);
        setChatSessions([]);
      } finally {
        setLoading(false);
      }
    };

    fetchChatSessions();
  }, [setChatSessions]);

  /* ----------------------------------------------------
     SYNC WITH CHATWINDOW
  ---------------------------------------------------- */
  useEffect(() => {
    if (!Array.isArray(chatSessions)) {
      return;
    }

    setChatSessionsLocal((prev) => {
      const prevIds = prev.map((s) => s.id).join(',');
      const nextIds = chatSessions.map((s) => s?.id).join(',');
      if (prevIds === nextIds) {
        return prev;
      }
      return chatSessions.filter((s) => s && s.id);
    });

    // ✅ NEW: once parent tells us there *are* sessions,
    // drop the NO_HISTORY error so list renders.
    if (chatSessions.length > 0) {
      setLoadError('');
    }
  }, [chatSessions]);

  /* ----------------------------------------------------
     FILTER SESSIONS
  ---------------------------------------------------- */
  const filteredSessions = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) {
      return localChatSessions;
    }
    return localChatSessions.filter((s) =>
      s.title.toLowerCase().includes(term)
    );
  }, [searchTerm, localChatSessions]);

  /* Delete modal handlers */
  const openDeleteModal = (session) => {
    setSessionToDelete(session);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!sessionToDelete) {
      return;
    }
    try {
      let correlationId = generateCorrelationId();
      const userData = JSON.parse(localStorage.getItem('user') || '{}');
      const email = userData?.username;
      const backendToken = userData.backendToken;
      const baseUrl = process.env.REACT_APP_API_BASE_URL;

      logUIEvent(
        `${correlationId} | ${email} | frontend | deleting particular chat session | /api/chat/session/${sessionToDelete.id}`
      );

      const res = await fetch(
        `${baseUrl}/api/chat/session/${encodeURIComponent(sessionToDelete.id)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${backendToken}`,
            'Content-Type': 'application/json',
            'x-correlation-id': correlationId,
          },
        }
      );

      correlationId = res.headers.get('x-correlation-id') || correlationId;

      if (!res.ok) {
        const text = await res.text();

        logUIError(
          `${correlationId} | ${email} | frontend | particular chat session delete error | /api/chat/session/${sessionToDelete.id} | ${text}`
        );

        throw new Error(`Failed to delete: ${text}`);
      }

      logUIEvent(
        `${correlationId} | ${email} | frontend | particular chat session deleted successfully | /api/chat/session/${sessionToDelete.id}`
      );
      // -----------------------------------------
      // EXISTING CODE (kept as-is)
      // -----------------------------------------
      setChatSessionsLocal((prev) =>
        prev.filter((s) => s.id !== sessionToDelete.id)
      );
      setChatSessions((prev) =>
        prev.filter((s) => s.id !== sessionToDelete.id)
      );

      // -------------------------------------------------
      //   NEW LOGIC — If the deleted session is active
      // -------------------------------------------------
      if (sessionToDelete.id === currentSessionId) {
        // Reset filters (same pattern as New Chat button)
        setActiveFilters({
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

        // Switch ChatWindow to a brand-new session
        // setCurrentSessionId(null, []) tells ChatArea to reset its UI
        setCurrentSessionId(null, []);

        // Trigger new chat like ChatGPT
        startNewChat();
      }
    } catch {
      alert('Failed to delete chat session. Please try again.');
    } finally {
      setIsDeleteModalOpen(false);
      setSessionToDelete(null);
    }
  };

  const handleCancelDelete = () => {
    setIsDeleteModalOpen(false);
    setSessionToDelete(null);
  };

  /* ----------------------------------------------------
     RENDER
  ---------------------------------------------------- */
  return (
    <div className={`sidebar ${isOpen ? 'open' : 'collapsed'}`}>
      <div className="sidebar-header">
        {isOpen ? <span className="sidebar-title">History</span> : null}

        <button
          aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          className="toggle-btn"
          onClick={toggleSidebar}
        >
          {isOpen ? <FiChevronLeft /> : <FiChevronRight />}
        </button>
      </div>

      {isOpen ? (
        <>
          <div className="historySidebar_NewChatContainer">
            <button
              className="historySidebar_NewChatSessionIcon"
              title="Start New Chat"
              onClick={() => {
                if (typeof exitTemporaryMode === 'function') {
                  exitTemporaryMode(); //   NEW
                }

                setActiveFilters({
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

                startNewChat();
              }}
            >
              <FaRegEdit className="historySidebar_NewChatIcon" />
              <span className="historySidebar_NewChatLabel">New Chat</span>
            </button>
          </div>

          <div className="historySidebar_SearchContainer">
            <BiSolidSearchAlt2 className="historySidebar_SearchContainer_SearchIcon" />
            <input
              aria-label="Search chat history"
              className="search-input"
              placeholder="Search"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {loading ? (
            <div className="historySidebar_LoaderWrapper">
              <div className="historySidebar_Loader" />
              <p className="historySidebar_LoaderText">Loading sessions…</p>
            </div>
          ) : loadError === 'NO_HISTORY' ? (
            <div className="historySidebar_Status historySidebar_ChatListContainer">
              No history found.
            </div>
          ) : (
            <ul className="historySidebar_ChatListContainer">
              {filteredSessions.length > 0 ? null : (
                <li className="historySidebar_Empty">No sessions found.</li>
              )}

              {filteredSessions.map((session) => (
                <li
                  className={`historySidebar_ChatListItem ${
                    session.id === currentSessionId ? 'active' : ''
                  }`}
                  key={session.id}
                >
                  <div className="historySidebar_ChatListItemContent">
                    <button
                      className="historySidebar_ChatListContainer-button"
                      title={session.title}
                      onClick={() => {
                        if (typeof exitTemporaryMode === 'function') {
                          exitTemporaryMode();
                        }

                        logUIEvent(
                          `${generateCorrelationId()} | ${session.id} | frontend | open chat session | history item click`
                        );

                        hs_handleSessionClick({
                          session,
                          clickLockRef,
                          setCurrentSessionId,
                          setActiveFilters,
                        });
                      }}
                    >
                      <div className="historySidebar_ChatTitle">
                        {session.title}
                      </div>
                    </button>

                    <FaTrashAlt
                      className="historySidebar_DeleteIcon"
                      title="Delete chat"
                      onClick={() => openDeleteModal(session)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}

      <Modal
        className="deleteModal"
        isOpen={isDeleteModalOpen}
        overlayClassName="deleteModalOverlay"
        onRequestClose={handleCancelDelete}
      >
        <h2>Delete Chat</h2>
        <p>
          Are you sure you want to delete{' '}
          <strong>{sessionToDelete?.title || 'this chat'}</strong>?
        </p>
        <div className="deleteModal_Actions">
          <button className="confirm-btn" onClick={handleConfirmDelete}>
            Yes, Delete
          </button>
          <button className="cancel-btn" onClick={handleCancelDelete}>
            Cancel
          </button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- Prop Types ---------------- */
HistorySidebar.propTypes = {
  isOpen: PropTypes.bool,
  toggleSidebar: PropTypes.func,
  startNewChat: PropTypes.func,
  setCurrentSessionId: PropTypes.func,
  currentSessionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  setActiveFilters: PropTypes.func,
  chatSessions: PropTypes.array,
  setChatSessions: PropTypes.func,
  exitTemporaryMode: PropTypes.func,
};
