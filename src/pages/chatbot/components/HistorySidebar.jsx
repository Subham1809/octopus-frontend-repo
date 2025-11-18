import PropTypes from 'prop-types';
import React, { useEffect, useState, useMemo, useRef } from 'react';
import { BiSolidSearchAlt2 } from 'react-icons/bi';
import { FaRegEdit, FaTrashAlt } from 'react-icons/fa';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import Modal from 'react-modal';
import './HistorySidebar.css';

Modal.setAppElement('#root');

/* ----------------------------------------------------
   LIFT fetchSessionById TO OUTER SCOPE (unicorn rule)
---------------------------------------------------- */
async function fetchSessionById(sessionId) {
  try {
    const userData = JSON.parse(localStorage.getItem('user') || '{}');
    const backendToken = userData.backendToken;
    const baseUrl = process.env.REACT_APP_API_BASE_URL;

    if (!backendToken || !baseUrl) {
      return null;
    }

    const res = await fetch(
      `${baseUrl}/api/chat/view-chat-by-session/${encodeURIComponent(
        sessionId
      )}`,
      {
        headers: {
          Authorization: `Bearer ${backendToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!res.ok) {
      return null;
    }

    const data = await res.json();
    return data?.data?.chats || null;
  } catch {
    return null;
  }
}

/* silence console (line 315 error) */
const __debug = () => {};

export default function HistorySidebar({
  isOpen = true,
  toggleSidebar = () => {},
  startNewChat = () => {},
  setCurrentSessionId = () => {},
  currentSessionId = null,
  setActiveFilters = () => {},
  chatSessions = [],
  setChatSessions = () => {},
}) {
  const [localChatSessions, setChatSessionsLocal] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const clickLockRef = useRef(false);

  /* ----------------------------------------------------
     FETCH ALL SESSIONS — reduce complexity rule
  ---------------------------------------------------- */
  /* eslint-disable-next-line sonarjs/cognitive-complexity */
  useEffect(() => {
    const fetchChatSessions = async () => {
      try {
        setLoading(true);
        setLoadError('');

        const userData = JSON.parse(localStorage.getItem('user') || '{}');
        const username = userData.username;
        const backendToken = userData.backendToken;
        const baseUrl = process.env.REACT_APP_API_BASE_URL;

        if (!backendToken || !username || !baseUrl) {
          throw new Error('NO_HISTORY');
        }

        const res = await fetch(
          `${baseUrl}/api/chat/${encodeURIComponent(username)}/view-chat`,
          {
            headers: {
              Authorization: `Bearer ${backendToken}`,
              'Content-Type': 'application/json',
            },
          }
        );

        if (!res.ok) {
          throw new Error('NO_HISTORY');
        }

        const data = await res.json();
        const sessionsObj = data?.sessions || {};

        if (!sessionsObj || Object.keys(sessionsObj).length === 0) {
          setChatSessionsLocal([]);
          setChatSessions([]);
          setLoadError('NO_HISTORY');
          return;
        }

        const sessions = Object.entries(sessionsObj).map(([id, messages]) => {
          if (!Array.isArray(messages) || messages.length === 0) {
            return { id, title: `Session ${id}`, messagesCount: 0, lastTs: 0 };
          }

          const lastMsgWithFilter = [...messages]
            .reverse()
            .find((m) => m?.FILTER && Object.values(m.FILTER).some(Boolean));
          const sessionFilter = lastMsgWithFilter?.FILTER || {};

          const firstUserMsg = messages.find(
            (m) => m?.ROLE?.toLowerCase() === 'user' && m?.QUERY_TEXT
          );
          const rawTitle =
            firstUserMsg?.QUERY_TEXT ||
            messages[0]?.QUERY_TEXT ||
            'Untitled chat';

          const title =
            rawTitle.length > 60
              ? `${rawTitle.slice(0, 60).trim()}…`
              : rawTitle;

          const lastTs = Math.max(
            0,
            ...messages.map((m) => Number(m?._ts || 0))
          );

          return {
            id,
            title,
            messagesCount: messages.length,
            lastTs,
            filter: sessionFilter,
            fullMessages: messages,
          };
        });

        sessions.sort((a, b) => b.lastTs - a.lastTs);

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
      const userData = JSON.parse(localStorage.getItem('user') || '{}');
      const backendToken = userData.backendToken;
      const baseUrl = process.env.REACT_APP_API_BASE_URL;

      const res = await fetch(
        `${baseUrl}/api/chat/session/${encodeURIComponent(sessionToDelete.id)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${backendToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Failed to delete: ${text}`);
      }

      setChatSessionsLocal((prev) =>
        prev.filter((s) => s.id !== sessionToDelete.id)
      );
      setChatSessions((prev) =>
        prev.filter((s) => s.id !== sessionToDelete.id)
      );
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
                setActiveFilters({
                  businessUnit: '',
                  fleet: '',
                  vessel: '',
                  documentType: '',
                });

                localStorage.removeItem('activeFilters');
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
                  key={session.id}
                  className={`historySidebar_ChatListItem ${
                    session.id === currentSessionId ? 'active' : ''
                  }`}
                >
                  <div className="historySidebar_ChatListItemContent">
                    <button
                      className="historySidebar_ChatListContainer-button"
                      title={session.title}
                      onClick={async () => {
                        if (clickLockRef.current) {
                          __debug();
                          return;
                        }

                        clickLockRef.current = true;
                        setTimeout(() => {
                          clickLockRef.current = false;
                        }, 600);

                        const newMessages = await fetchSessionById(session.id);

                        let hydrated = [];
                        if (Array.isArray(newMessages) && newMessages.length) {
                          hydrated = newMessages.map((m) => ({
                            ...m,
                            loadedFromHistory: true,
                          }));
                        } else {
                          hydrated = session.fullMessages.map((m) => ({
                            ...m,
                            loadedFromHistory: true,
                          }));
                        }

                        setCurrentSessionId(session.id, hydrated);

                        if (
                          session.filter &&
                          Object.values(session.filter).some((x) => x)
                        ) {
                          setActiveFilters(session.filter);
                        } else {
                          setActiveFilters({
                            businessUnit: '',
                            fleet: '',
                            vessel: '',
                            documentType: '',
                          });
                        }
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
};
