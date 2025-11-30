/* ============================================
   IMPORTS
============================================ */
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
import Toast from '../../../components/toast/Toast.jsx';

Modal.setAppElement('#root');

const HEADER_CORRELATION_ID = 'x-correlation-id';

/* ============================================
   FETCH MESSAGES
============================================ */
async function fetchSessionById(sessionId) {
  let correlationId = generateCorrelationId();
  const userData = JSON.parse(localStorage.getItem('user') || '{}');
  const email = userData?.username;
  const backendToken = userData?.backendToken;
  const baseUrl = process.env.REACT_APP_API_BASE_URL;

  try {
    logUIEvent(
      `${correlationId} | ${email} | frontend | fetching session messages | /api/chat/view-chat-by-session/${sessionId}`
    );

    if (!backendToken || !baseUrl) {
      throw new Error('missing config');
    }

    const res = await fetch(
      `${baseUrl}/api/chat/view-chat-by-session/${encodeURIComponent(sessionId)}`,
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
      `${correlationId} | ${email} | frontend | success fetching session messages`
    );

    return data?.data?.chats || null;
  } catch (error) {
    logUIError(
      `${correlationId} | ${email} | frontend | error fetching session messages | ${error.message}`
    );
    return null;
  }
}

/* No console */
const __debug = () => {};

/* ============================================
   HELPERS — unchanged
============================================ */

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
    `${correlationId} | ${username} | frontend | fetching chat sessions`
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
      `${correlationId} | ${username} | frontend | error fetching chat sessions | status ${res.status}`
    );
    throw new Error('NO_HISTORY');
  }

  logUIEvent(
    `${correlationId} | ${username} | frontend | success fetching chat sessions`
  );

  return res.json();
}

function hs_parseSession(id, messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return { id, title: `Session ${id}`, messagesCount: 0, lastTs: 0 };
  }

  const lastChat = messages.at(-1);
  const sessionFilter = lastChat?.FILTER || {};
  const firstUserMsg = messages.find(
    (m) => m?.ROLE?.toLowerCase() === 'user' && m?.QUERY_TEXT
  );

  const raw =
    firstUserMsg?.QUERY_TEXT || messages[0]?.QUERY_TEXT || 'Untitled chat';
  const title = raw.length > 60 ? `${raw.slice(0, 60).trim()}…` : raw;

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

  const arr = Object.entries(sessionsObj).map(([id, msgs]) =>
    hs_parseSession(id, msgs)
  );

  arr.sort((a, b) => b.lastTs - a.lastTs);

  return arr;
}

/* FILTER NORMALIZER (unchanged) */
export function hs_normalizeFilterFromHistory(filter) {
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

  if (!filter || typeof filter !== 'object') {
    return empty;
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

/* CLICK HANDLERS */
function hs_shouldSkipClick(lock) {
  if (lock.current) {
    return true;
  }

  lock.current = true;

  setTimeout(() => {
    lock.current = false;
  }, 600);

  return false;
}

async function hs_hydrateMessages(session, newList) {
  if (Array.isArray(newList) && newList.length > 0) {
    return newList.map((m) => ({ ...m, loadedFromHistory: true }));
  }

  return session.fullMessages.map((m) => ({ ...m, loadedFromHistory: true }));
}

function hs_applySessionFilters(session, setActiveFilters) {
  const raw = session.filter;

  if (raw && Object.values(raw).some(Boolean)) {
    setActiveFilters(hs_normalizeFilterFromHistory(raw));
    return;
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

  const latest = await fetchSessionById(session.id);
  const hydrated = await hs_hydrateMessages(session, latest);

  setCurrentSessionId(session.id, hydrated);
  hs_applySessionFilters(session, setActiveFilters);
}

/* ============================================
   DELETE HELPERS — unchanged logic
============================================ */

async function hs_deleteRequest(sessionToDelete, backendToken, baseUrl, email) {
  let correlationId = generateCorrelationId();

  logUIEvent(`${correlationId} | ${email} | frontend | deleting chat session`);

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

  // IMPORTANT FIX — treat 204 as success
  if (!res.ok && res.status !== 204) {
    const text = await res.text();
    logUIError(
      `${correlationId} | ${email} | frontend | delete error | ${text}`
    );
    throw new Error(text || 'Delete failed');
  }

  logUIEvent(`${correlationId} | ${email} | frontend | delete success`);
}

function hs_removeSessionFromUI(sessionToDelete, setLocal, setParent) {
  setLocal((prev) => prev.filter((s) => s.id !== sessionToDelete.id));
  setParent((prev) => prev.filter((s) => s.id !== sessionToDelete.id));
}

function hs_resetIfDeletedWasActive({
  sessionToDelete,
  currentSessionId,
  setActiveFilters,
  setCurrentSessionId,
  startNewChat,
}) {
  if (sessionToDelete.id !== currentSessionId) {
    return;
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

  setCurrentSessionId(null, []);
  startNewChat();
}

function hs_getUserDeleteConfig() {
  const userData = JSON.parse(localStorage.getItem('user') || '{}');
  return {
    email: userData?.username,
    backendToken: userData?.backendToken,
    baseUrl: process.env.REACT_APP_API_BASE_URL,
  };
}

function hs_onDeleteSuccess({
  sessionToDelete,
  currentSessionId,
  setLocal,
  setParent,
  setActiveFilters,
  setCurrentSessionId,
  startNewChat,
}) {
  hs_removeSessionFromUI(sessionToDelete, setLocal, setParent);

  hs_resetIfDeletedWasActive({
    sessionToDelete,
    currentSessionId,
    setActiveFilters,
    setCurrentSessionId,
    startNewChat,
  });
}

async function hs_confirmDelete({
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
}) {
  if (!sessionToDelete) {
    return;
  }

  try {
    const { email, backendToken, baseUrl } = hs_getUserDeleteConfig();

    await hs_deleteRequest(sessionToDelete, backendToken, baseUrl, email);

    hs_onDeleteSuccess({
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
    showToast('Unable to delete chat session.', error);
  } finally {
    setIsDeleteModalOpen(false);
    setSessionToDelete(null);
  }
}

/* ============================================
   SESSION ITEM COMPONENT
============================================ */
function SessionItem({
  session,
  currentSessionId,
  exitTemporaryMode,
  setCurrentSessionId,
  setActiveFilters,
  clickLockRef,
  isPreviewMode,
  openDeleteModal,
}) {
  return (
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
            if (exitTemporaryMode) {
              exitTemporaryMode();
            }

            logUIEvent(
              `${generateCorrelationId()} | ${session.id} | frontend | open chat`
            );

            hs_handleSessionClick({
              session,
              clickLockRef,
              setCurrentSessionId,
              setActiveFilters,
            });
          }}
        >
          <div className="historySidebar_ChatTitle">{session.title}</div>
        </button>

        {/* <FaTrashAlt
          className={`historySidebar_DeleteIcon ${
            isPreviewMode ? 'disabled' : ''
          }`}
          title={isPreviewMode ? 'Disabled in preview mode' : 'Delete chat'}
          onClick={() => {
            if (!isPreviewMode) {
              openDeleteModal(session);
            }
          }}
        /> */}
        {!isPreviewMode && (
          <FaTrashAlt
            className="historySidebar_DeleteIcon"
            title="Delete chat"
            onClick={() => openDeleteModal(session)}
          />
        )}
      </div>
    </li>
  );
}

/* PropTypes */
SessionItem.propTypes = {
  session: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    title: PropTypes.string,
    fullMessages: PropTypes.array,
  }).isRequired,
  currentSessionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  exitTemporaryMode: PropTypes.func,
  setCurrentSessionId: PropTypes.func.isRequired,
  setActiveFilters: PropTypes.func.isRequired,
  clickLockRef: PropTypes.object.isRequired,
  isPreviewMode: PropTypes.bool,
  openDeleteModal: PropTypes.func.isRequired,
};

/* ============================================
   RENDER HELPERS (A2 — outside component)
============================================ */

function HS_Header({ isOpen, toggleSidebar }) {
  return (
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
  );
}

HS_Header.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  toggleSidebar: PropTypes.func.isRequired,
};

function HS_NewChatBlock({
  isPreviewMode,
  exitTemporaryMode,
  setActiveFilters,
  startNewChat,
}) {
  return (
    <div className="historySidebar_NewChatContainer">
      <button
        className={`historySidebar_NewChatSessionIcon ${
          isPreviewMode ? 'disabled-btn' : ''
        }`}
        title={isPreviewMode ? 'Disabled in preview mode' : 'Start New Chat'}
        disabled={isPreviewMode}
        onClick={() => {
          if (isPreviewMode) {
            return;
          }

          if (exitTemporaryMode) {
            exitTemporaryMode();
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
  );
}

HS_NewChatBlock.propTypes = {
  isPreviewMode: PropTypes.bool.isRequired,
  exitTemporaryMode: PropTypes.func,
  setActiveFilters: PropTypes.func.isRequired,
  startNewChat: PropTypes.func.isRequired,
};

function HS_SearchBlock({ searchTerm, setSearchTerm }) {
  return (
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
  );
}

HS_SearchBlock.propTypes = {
  searchTerm: PropTypes.string.isRequired,
  setSearchTerm: PropTypes.func.isRequired,
};

function HS_SessionList({
  filteredSessions,
  currentSessionId,
  exitTemporaryMode,
  setCurrentSessionId,
  setActiveFilters,
  clickLockRef,
  isPreviewMode,
  openDeleteModal,
}) {
  if (filteredSessions.length === 0) {
    return (
      <ul className="historySidebar_ChatListContainer">
        <li className="historySidebar_Empty">No sessions found.</li>
      </ul>
    );
  }

  return (
    <ul className="historySidebar_ChatListContainer">
      {filteredSessions.map((session) => (
        <SessionItem
          key={session.id}
          session={session}
          currentSessionId={currentSessionId}
          exitTemporaryMode={exitTemporaryMode}
          setCurrentSessionId={setCurrentSessionId}
          setActiveFilters={setActiveFilters}
          clickLockRef={clickLockRef}
          isPreviewMode={isPreviewMode}
          openDeleteModal={openDeleteModal}
        />
      ))}
    </ul>
  );
}

HS_SessionList.propTypes = {
  filteredSessions: PropTypes.array.isRequired,
  currentSessionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  exitTemporaryMode: PropTypes.func,
  setCurrentSessionId: PropTypes.func.isRequired,
  setActiveFilters: PropTypes.func.isRequired,
  clickLockRef: PropTypes.object.isRequired,
  isPreviewMode: PropTypes.bool.isRequired,
  openDeleteModal: PropTypes.func.isRequired,
};

/* ============================================
   MAIN COMPONENT — simplified return
============================================ */

export default function HistorySidebar(props) {
  const {
    isOpen = true,
    toggleSidebar = () => {},
    startNewChat = () => {},
    setCurrentSessionId = () => {},
    currentSessionId = null,
    setActiveFilters = () => {},
    chatSessions = [],
    setChatSessions = () => {},
    exitTemporaryMode = () => {},
    isPreviewMode = false,
    previewEmail = null,
  } = props;

  const [localChatSessions, setLocal] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const clickLockRef = useRef(false);
  const [toast, setToast] = useState({
    show: false,
    type: 'success',
    message: '',
  });

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
  };

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setLoadError('');

        const userData = JSON.parse(localStorage.getItem('user') || '{}');
        const baseUrl = process.env.REACT_APP_API_BASE_URL;
        const { username, backendToken } = hs_validateUserConfig(
          userData,
          baseUrl
        );

        const finalUsername = isPreviewMode ? previewEmail : username;

        const data = await hs_fetchSessions(
          finalUsername,
          backendToken,
          baseUrl
        );
        const sessions = hs_transformSessions(data?.sessions || {});

        if (sessions.length === 0) {
          setLocal([]);
          setChatSessions([]);
          setLoadError('NO_HISTORY');
          return;
        }

        setLocal(sessions);
        setChatSessions(sessions);
      } catch {
        setLoadError('NO_HISTORY');
        setLocal([]);
        setChatSessions([]);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [setChatSessions, isPreviewMode, previewEmail]);

  useEffect(() => {
    if (!Array.isArray(chatSessions)) {
      return;
    }

    setLocal((prev) => {
      const prevIds = prev.map((s) => s.id).join(',');
      const nextIds = chatSessions.map((s) => s?.id).join(',');

      if (prevIds === nextIds) {
        return prev;
      }

      return chatSessions.filter((s) => s && s.id);
    });

    if (chatSessions.length > 0) {
      setLoadError('');
    }
  }, [chatSessions]);

  const filteredSessions = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) {
      return localChatSessions;
    }
    return localChatSessions.filter((s) =>
      s.title.toLowerCase().includes(term)
    );
  }, [searchTerm, localChatSessions]);

  const openDeleteModal = (session) => {
    setSessionToDelete(session);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = () =>
    hs_confirmDelete({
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
    });

  const handleCancelDelete = () => {
    setIsDeleteModalOpen(false);
    setSessionToDelete(null);
  };

  /* SIMPLIFIED JSX USING HELPERS */
  return (
    <div className={`sidebar ${isOpen ? 'open' : 'collapsed'}`}>
      <HS_Header isOpen={isOpen} toggleSidebar={toggleSidebar} />

      {isOpen ? (
        <>
          <HS_NewChatBlock
            isPreviewMode={isPreviewMode}
            exitTemporaryMode={exitTemporaryMode}
            setActiveFilters={setActiveFilters}
            startNewChat={startNewChat}
          />

          <HS_SearchBlock
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
          />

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
            <HS_SessionList
              filteredSessions={filteredSessions}
              currentSessionId={currentSessionId}
              exitTemporaryMode={exitTemporaryMode}
              setCurrentSessionId={setCurrentSessionId}
              setActiveFilters={setActiveFilters}
              clickLockRef={clickLockRef}
              isPreviewMode={isPreviewMode}
              openDeleteModal={openDeleteModal}
            />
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
      <Toast
        show={toast.show}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, show: false })}
      />
    </div>
  );
}

/* PropTypes */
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
  isPreviewMode: PropTypes.bool,
  previewEmail: PropTypes.string,
};
