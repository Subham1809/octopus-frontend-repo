// ✅ External library imports
import PropTypes from 'prop-types';
import React, { useState } from 'react';
import { BiSolidSearchAlt2 } from 'react-icons/bi';
import { FaRegEdit, FaTrashAlt } from 'react-icons/fa';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import Modal from 'react-modal';

// ✅ Local styles
import './HistorySidebar.css';

// ✅ Bind react-modal to root app element for accessibility
Modal.setAppElement('#root');

/**
 * HistorySidebar Component
 * ------------------------
 * A collapsible sidebar that displays past chat sessions,
 * provides search functionality, allows starting a new chat,
 * and supports deleting sessions with confirmation.
 */
export default function HistorySidebar({
  isOpen = true,
  toggleSidebar = () => {},
  startNewChat = () => {},
  chatSessions = [],
  setCurrentSessionId = () => {},
  currentSessionId = null,
  deleteSession = () => {}, // 🆕 Prop: delete handler
}) {
  // 🆕 State to manage delete confirmation modal
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState(null);

  /**
   * Open modal for a selected session
   */
  const openDeleteModal = (session) => {
    setSessionToDelete(session);
    setIsDeleteModalOpen(true);
  };

  /**
   * Confirm delete and close modal
   */
  const handleConfirmDelete = () => {
    if (sessionToDelete) {
      deleteSession(sessionToDelete.id);
    }
    setIsDeleteModalOpen(false);
    setSessionToDelete(null);
  };

  /**
   * Cancel delete and close modal
   */
  const handleCancelDelete = () => {
    setIsDeleteModalOpen(false);
    setSessionToDelete(null);
  };

  return (
    <div className={`sidebar ${isOpen ? 'open' : 'collapsed'}`}>
      {/* 🔹 Sidebar Header */}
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

      {/* 🔹 Sidebar Content */}
      {isOpen && (
        <>
          {/* ➕ New Chat Button */}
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

          {/* 🔍 Search Input */}
          <div className="historySidebar_SearchContainer">
            <BiSolidSearchAlt2 className="historySidebar_SearchContainer_SearchIcon" />
            <input
              aria-label="Search chat history"
              className="search-input"
              placeholder="Search"
              type="text"
            />
          </div>

          {/* 📝 Chat Session List */}
          <ul className="historySidebar_ChatListContainer">
            {chatSessions.map((session) => (
              <li
                className={`historySidebar_ChatListItem ${
                  session.id === currentSessionId ? 'active' : ''
                }`}
                key={session.id}
              >
                <div className="historySidebar_ChatListItemContent">
                  <button
                    className="historySidebar_ChatListContainer-button"
                    title={session.title || `Chat ${session.id}`}
                    onClick={() => setCurrentSessionId(session.id)}
                  >
                    {session.title ||
                      `Chat ${new Date(session.id).toLocaleString()}`}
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
        </>
      )}

      {/* 🆕 Delete Confirmation Modal */}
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

// ✅ PropTypes
HistorySidebar.propTypes = {
  isOpen: PropTypes.bool,
  toggleSidebar: PropTypes.func,
  startNewChat: PropTypes.func,
  chatSessions: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      title: PropTypes.string,
    })
  ),
  setCurrentSessionId: PropTypes.func,
  currentSessionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  deleteSession: PropTypes.func, // 🆕 delete handler required
};
