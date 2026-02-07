import PropTypes from 'prop-types';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BiSolidSearchAlt2 } from 'react-icons/bi';
import { FaRegEdit, FaTrashAlt } from 'react-icons/fa';
import { FiTrash2 } from 'react-icons/fi';
import Modal from 'react-modal';

import './HistorySidebar.css';
import { NO_HISTORY_ERROR, EMPTY_FILTERS } from '../chatbot.constants.js';
import {
  validateUserConfig,
  fetchUserSessions,
  transformSessions,
  handleSessionClick,
  normalizeFilterFromHistory,
  confirmDelete,
} from './HistorySidebar.helpers.js';
import CloseIcon from '../../../assets/Close_Icon.png';
import OpenIcon from '../../../assets/Open_Icon.png';
import Toast from '../../../components/toast/Toast.jsx';
import { getValidAccessToken } from '../../../utils/auth.js';

Modal.setAppElement('#root');

/* ============================================
   SESSION ITEM COMPONENT
============================================ */
function SessionItem({
  session,
  currentSessionId,
  exitTemporaryMode,
  setCurrentSessionId,
  setActiveFilters,
  setSessionLoading,
  clickLockRef,
  isPreviewMode,
  openDeleteModal,
  setIsTemporary,
  isHydratingFromHistoryRef,
  setSessionLiveMessages,
  setChatResetKey,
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
            //  ALWAYS leave temporary mode when clicking a saved session
            if (setIsTemporary) {
              setIsTemporary(false);
            }

            // Restore normal mode instantly
            if (exitTemporaryMode) {
              exitTemporaryMode();
            }

            // Now safely switch to selected session
            handleSessionClick({
              session,
              clickLockRef,
              setCurrentSessionId,
              setActiveFilters,
              setSessionLoading,
              isHydratingFromHistoryRef,
              setSessionLiveMessages,
              setChatResetKey,
            });
          }}
        >
          <div className="historySidebar_ChatTitle">{session.title}</div>
        </button>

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

SessionItem.propTypes = {
  session: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    title: PropTypes.string,
    fullMessages: PropTypes.array,
    filter: PropTypes.object,
  }).isRequired,
  currentSessionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  exitTemporaryMode: PropTypes.func,
  setCurrentSessionId: PropTypes.func.isRequired,
  setActiveFilters: PropTypes.func.isRequired,

  setSessionLoading: PropTypes.func.isRequired,
  clickLockRef: PropTypes.object.isRequired,
  isPreviewMode: PropTypes.bool,
  openDeleteModal: PropTypes.func.isRequired,
  setIsTemporary: PropTypes.func,
  isHydratingFromHistoryRef: PropTypes.object.isRequired,
  setSessionLiveMessages: PropTypes.func.isRequired,
  setChatResetKey: PropTypes.func.isRequired,
};

/* ============================================
   RENDER HELPERS (HEADER / NEW CHAT / SEARCH)
============================================ */

function HSHeader({ isOpen, toggleSidebar }) {
  return (
    <div className="sidebar-header">
      {isOpen ? <span className="sidebar-title">History</span> : null}

      <button
        aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        className="toggle-btn"
        onClick={toggleSidebar}
      >
        <img
          alt={isOpen ? 'Open sidebar' : 'Close sidebar'}
          className="sidebar-toggle-icon"
          src={isOpen ? OpenIcon : CloseIcon}
        />
      </button>
    </div>
  );
}

HSHeader.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  toggleSidebar: PropTypes.func.isRequired,
};

function HSNewChatBlock({
  isPreviewMode,
  exitTemporaryMode,
  setActiveFilters,
  startNewChat,
  currentSessionId,
}) {
  return (
    <div className="historySidebar_NewChatContainer">
      <button
        className={`historySidebar_NewChatSessionIcon ${
          isPreviewMode ? 'disabled-btn' : ''
        }`}
        disabled={isPreviewMode}
        title={isPreviewMode ? 'Disabled in preview mode' : 'Start New Chat'}
        onClick={() => {
          if (isPreviewMode) {
            return;
          }

          //  GUARD: already in New Chat → do nothing
          if (!currentSessionId) {
            return;
          }

          //  FORCE FILTER RESET FIRST
          setActiveFilters({ ...EMPTY_FILTERS });

          // Exit temp mode if needed
          if (exitTemporaryMode) {
            exitTemporaryMode();
          }

          // Start fresh chat
          startNewChat();
        }}
      >
        <FaRegEdit className="historySidebar_NewChatIcon" />
        <span className="historySidebar_NewChatLabel">New Chat</span>
      </button>
    </div>
  );
}

HSNewChatBlock.propTypes = {
  isPreviewMode: PropTypes.bool.isRequired,
  exitTemporaryMode: PropTypes.func,
  setActiveFilters: PropTypes.func.isRequired,
  startNewChat: PropTypes.func.isRequired,
  currentSessionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
};

function HSSearchBlock({ searchTerm, setSearchTerm }) {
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

HSSearchBlock.propTypes = {
  searchTerm: PropTypes.string.isRequired,
  setSearchTerm: PropTypes.func.isRequired,
};

function HSSessionList({
  filteredSessions,
  currentSessionId,
  exitTemporaryMode,
  setCurrentSessionId,
  setActiveFilters,
  setSessionLoading,
  clickLockRef,
  isPreviewMode,
  openDeleteModal,
  switchingFromTemp,
  setIsTemporary,
  isHydratingFromHistoryRef,
  setSessionLiveMessages,
  setChatResetKey,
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
          clickLockRef={clickLockRef}
          currentSessionId={currentSessionId}
          exitTemporaryMode={exitTemporaryMode}
          isPreviewMode={isPreviewMode}
          key={session.id}
          openDeleteModal={openDeleteModal}
          session={session}
          setActiveFilters={setActiveFilters}
          setCurrentSessionId={setCurrentSessionId}
          setSessionLoading={setSessionLoading}
          setIsTemporary={setIsTemporary}
          switchingFromTemp={switchingFromTemp}
          isHydratingFromHistoryRef={isHydratingFromHistoryRef}
          setSessionLiveMessages={setSessionLiveMessages}
          setChatResetKey={setChatResetKey}
        />
      ))}
    </ul>
  );
}

HSSessionList.propTypes = {
  filteredSessions: PropTypes.array.isRequired,
  currentSessionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  exitTemporaryMode: PropTypes.func,
  setCurrentSessionId: PropTypes.func.isRequired,
  setActiveFilters: PropTypes.func.isRequired,
  setSessionLoading: PropTypes.func.isRequired,
  clickLockRef: PropTypes.object.isRequired,
  isPreviewMode: PropTypes.bool.isRequired,
  openDeleteModal: PropTypes.func.isRequired,
  switchingFromTemp: PropTypes.object,
  setIsTemporary: PropTypes.func,
  isHydratingFromHistoryRef: PropTypes.object.isRequired,
  setSessionLiveMessages: PropTypes.func.isRequired,
  setChatResetKey: PropTypes.func.isRequired,
};

/* ============================================
   MAIN COMPONENT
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
    setIsTemporary = () => {},
    resetChatUI,
    isHydratingFromHistoryRef,
    setSessionLiveMessages,
    setChatResetKey,
    setSessionLoading,
  } = props;

  const [localChatSessions, setLocalChatSessions] = useState([]);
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

  useEffect(() => {
    let timer;

    if (toast.show) {
      timer = setTimeout(() => {
        setToast((prev) => ({ ...prev, show: false }));
      }, 3000); // auto close after 3 seconds
    }

    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [toast.show]);

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
  };

  /* Load sessions on mount / previewEmail change */
  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setLoadError('');

        const userData = JSON.parse(localStorage.getItem('user') || '{}');
        const baseUrl = process.env.REACT_APP_API_BASE_URL;
        const { userId } = validateUserConfig(userData, baseUrl);
        const backendToken = await getValidAccessToken();

        if (!backendToken) {
          return;
        }
        const finalUserId = isPreviewMode ? previewEmail : userId;

        const data = await fetchUserSessions(
          finalUserId,
          backendToken,
          baseUrl
        );
        const sessions = transformSessions(data?.sessions || {});

        if (sessions.length === 0) {
          setLocalChatSessions([]);
          setChatSessions([]);
          setLoadError(NO_HISTORY_ERROR);
          return;
        }

        setLocalChatSessions(sessions);
        setChatSessions(sessions);
      } catch {
        setLoadError(NO_HISTORY_ERROR);
        setLocalChatSessions([]);
        setChatSessions([]);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [setChatSessions, isPreviewMode, previewEmail]);

  /* Sync local list when parent chatSessions changes */
  useEffect(() => {
    if (!Array.isArray(chatSessions)) {
      return;
    }

    setLocalChatSessions((prev) => {
      const prevIds = prev.map((s) => s.id).join(',');
      const nextIds = chatSessions.map((s) => s?.id).join(',');

      if (prevIds === nextIds) {
        return prev;
      }

      return chatSessions.filter((s) => s?.id);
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

  const handleConfirmDelete = async () => {
    await confirmDelete({
      sessionToDelete,
      currentSessionId,
      setLocalChatSessions,
      setChatSessions,
      setActiveFilters,
      setCurrentSessionId,
      startNewChat,
      setIsDeleteModalOpen,
      setSessionToDelete,
      showToast,
    });

    if (sessionToDelete?.id === currentSessionId) {
      resetChatUI(); //  HARD RESET UI (Welcome Screen)
    }
  };

  const handleCancelDelete = () => {
    setIsDeleteModalOpen(false);
    setSessionToDelete(null);
  };

  const handleExternalFilterSet = (filterObj) => {
    const safeFilter =
      filterObj && typeof filterObj === 'object'
        ? normalizeFilterFromHistory(filterObj)
        : { ...EMPTY_FILTERS };

    setActiveFilters(safeFilter);
  };

  return (
    <div className={`sidebar ${isOpen ? 'open' : 'collapsed'}`}>
      <HSHeader isOpen={isOpen} toggleSidebar={toggleSidebar} />

      {isOpen ? (
        <>
          <HSNewChatBlock
            currentSessionId={currentSessionId}
            exitTemporaryMode={exitTemporaryMode}
            isPreviewMode={isPreviewMode}
            setActiveFilters={setActiveFilters}
            startNewChat={startNewChat}
          />

          <HSSearchBlock
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
          />

          {(() => {
            if (loading) {
              return (
                <div className="historySidebar_LoaderWrapper">
                  <div className="historySidebar_Loader" />
                  <p className="historySidebar_LoaderText">Loading sessions…</p>
                </div>
              );
            }
            if (loadError === NO_HISTORY_ERROR) {
              return (
                <div className="historySidebar_Status historySidebar_ChatListContainer no_hHistory">
                  No history found
                </div>
              );
            }
            return (
              <HSSessionList
                clickLockRef={clickLockRef}
                currentSessionId={currentSessionId}
                exitTemporaryMode={exitTemporaryMode}
                filteredSessions={filteredSessions}
                isPreviewMode={isPreviewMode}
                openDeleteModal={openDeleteModal}
                setActiveFilters={handleExternalFilterSet}
                setCurrentSessionId={setCurrentSessionId}
                setSessionLoading={setSessionLoading}
                setIsTemporary={setIsTemporary}
                isHydratingFromHistoryRef={isHydratingFromHistoryRef}
                setSessionLiveMessages={setSessionLiveMessages}
                setChatResetKey={setChatResetKey}
              />
            );
          })()}
        </>
      ) : null}

      <Modal
        shouldCloseOnOverlayClick
        className="deleteModal"
        isOpen={isDeleteModalOpen}
        overlayClassName="deleteModalOverlay"
        onRequestClose={handleCancelDelete}
      >
        {/* ICON (TOP) */}
        <button
          aria-label="Delete chat"
          className="deleteModalIconBtn"
          type="button"
          onClick={handleConfirmDelete}
        >
          <FiTrash2 size={18} />
        </button>

        {/* TEXT (BELOW ICON) */}
        <div className="deleteModalText">
          <h2 className="deleteModalTitle">Delete Chat</h2>

          <p className="deleteModalDesc">
            Are you sure you want to delete chat &nbsp;
            <span className="deleteModalChatTitle">
              “{sessionToDelete?.title || 'this chat'}”
            </span>
            ?
          </p>
        </div>

        {/* ACTIONS */}
        <div className="deleteModalActions">
          <button
            className="deletemodal_cancel-btn"
            type="button"
            onClick={handleCancelDelete}
          >
            Cancel
          </button>
          <button
            className="deletemodal_confirm-btn"
            type="button"
            onClick={handleConfirmDelete}
          >
            Yes, Delete
          </button>
        </div>
      </Modal>

      <Toast
        message={toast.message}
        show={toast.show}
        type={toast.type}
        onClose={() =>
          setToast((prev) => ({
            ...prev,
            show: false,
          }))
        }
      />
    </div>
  );
}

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
  setIsTemporary: PropTypes.func,
  resetChatUI: PropTypes.func,
  setSessionLoading: PropTypes.func.isRequired,
  isHydratingFromHistoryRef: PropTypes.object.isRequired,
  setSessionLiveMessages: PropTypes.func.isRequired,
  setChatResetKey: PropTypes.func.isRequired,
};
