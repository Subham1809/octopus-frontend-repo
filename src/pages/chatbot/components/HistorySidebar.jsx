import PropTypes from 'prop-types';
import React, { useEffect, useState, useMemo } from 'react';
import { BiSolidSearchAlt2 } from 'react-icons/bi';
import { FaRegEdit, FaTrashAlt } from 'react-icons/fa';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import Modal from 'react-modal';
import './HistorySidebar.css';

Modal.setAppElement('#root');

export default function HistorySidebar({
  isOpen = true,
  toggleSidebar = () => {},
  startNewChat = () => {},
  setCurrentSessionId = () => {},
  currentSessionId = null,
  setActiveFilters = () => {},
}) {
  const [chatSessions, setChatSessions] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Fetch chat sessions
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
          throw new Error('Missing token, username, or API base URL.');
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

        if (!res.ok)
          throw new Error(`Failed to fetch sessions (status ${res.status})`);

        const data = await res.json();
        const sessionsObj = data?.sessions || {};

        // 🔹 Transform into array
        const sessions = Object.entries(sessionsObj).map(([id, messages]) => {
          if (!Array.isArray(messages) || messages.length === 0) {
            return { id, title: `Session ${id}`, messagesCount: 0, lastTs: 0 };
          }

          // Find the last valid filter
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
            filter: sessionFilter, // Store correct filter
            fullMessages: messages, // Save full messages
          };
        });

        sessions.sort((a, b) => b.lastTs - a.lastTs);
        setChatSessions(sessions);
      } catch (err) {
        console.error('[HistorySidebar] Error fetching sessions:', err);
        setLoadError(err.message || 'Failed to fetch chat sessions.');
      } finally {
        setLoading(false);
      }
    };

    fetchChatSessions();
  }, []);

  // Filter by search
  const filteredSessions = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return chatSessions;
    return chatSessions.filter((s) => s.title.toLowerCase().includes(term));
  }, [searchTerm, chatSessions]);

  // Delete modal actions
  const openDeleteModal = (session) => {
    setSessionToDelete(session);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = () => {
    if (sessionToDelete) {
      setChatSessions((prev) =>
        prev.filter((s) => s.id !== sessionToDelete.id)
      );
    }
    setIsDeleteModalOpen(false);
    setSessionToDelete(null);
  };

  const handleCancelDelete = () => {
    setIsDeleteModalOpen(false);
    setSessionToDelete(null);
  };

  return (
    <div className={`sidebar ${isOpen ? 'open' : 'collapsed'}`}>
      {/* Header */}
      <div className="sidebar-header">
        {isOpen && <span className="sidebar-title">History</span>}
        <button
          aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          className="toggle-btn"
          onClick={toggleSidebar}
        >
          {isOpen ? <FiChevronLeft /> : <FiChevronRight />}
        </button>
      </div>

      {isOpen && (
        <>
          {/* New Chat Button */}
          <div className="historySidebar_NewChatContainer">
            <button
              className="historySidebar_NewChatSessionIcon"
              title="Start New Chat"
              onClick={startNewChat}
            >
              <FaRegEdit className="historySidebar_NewChatIcon" />
              <span className="historySidebar_NewChatLabel">New Chat</span>
            </button>
          </div>

          {/* Search */}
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

          {/* Status */}
          {loading && (
            <div className="historySidebar_LoaderWrapper">
              <div className="historySidebar_Loader" />
              <p className="historySidebar_LoaderText">Loading sessions…</p>
            </div>
          )}

          {!loading && loadError && (
            <div className="historySidebar_Status error">{loadError}</div>
          )}

          {/* Session List */}
          {!loading && !loadError && (
            <ul className="historySidebar_ChatListContainer">
              {filteredSessions.length === 0 && (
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
                      onClick={() => {
                        setCurrentSessionId(String(session.id));

                        // Safely apply last known filter
                        if (
                          session.filter &&
                          Object.values(session.filter).some(Boolean)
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
      )}

      {/* Delete Modal */}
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

HistorySidebar.propTypes = {
  isOpen: PropTypes.bool,
  toggleSidebar: PropTypes.func,
  startNewChat: PropTypes.func,
  setCurrentSessionId: PropTypes.func,
  currentSessionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  setActiveFilters: PropTypes.func,
};
