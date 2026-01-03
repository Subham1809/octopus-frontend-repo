import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import { FiArrowLeft } from 'react-icons/fi';

import UserScreen from './components/UserScreen.jsx';
import Chatbot from '../chatbot/chatbot.jsx';
import './UserManagement.css';

const UserManagement = ({
  chatUserEmail,
  setChatUserEmail,
  previewUser,
  setPreviewUser,
}) => {
  const [showEmbeddedChat, setShowEmbeddedChat] = useState(false);

  // Detect OLD MODE (chatUserEmail)
  useEffect(() => {
    if (chatUserEmail) {
      setShowEmbeddedChat(true);
    }
  }, [chatUserEmail]);

  // Detect NEW PREVIEW MODE (previewUser)
  useEffect(() => {
    if (previewUser) {
      setShowEmbeddedChat(true);
    }
  }, [previewUser]);

  const handleBackToUsers = () => {
    setShowEmbeddedChat(false);
    setChatUserEmail(null);
    setPreviewUser(null);
  };

  return (
    <div className="chat-wrapper min-height um-embedded-chat">
      {showEmbeddedChat && (previewUser || chatUserEmail) ? (
        <div className="um-chat-wrapper">
          <div className="um-chat-header">
            <button
              className="um-back-btn"
              type="button"
              onClick={handleBackToUsers}
            >
              <FiArrowLeft className="um-back-icon" />
              Back
            </button>
          </div>

          <div className="um-chat-content">
            {/* NEW MODE → pass previewUser */}
            {previewUser && <Chatbot previewUser={previewUser} />}

            {/* OLD MODE → pass chatUserEmail */}
            {!previewUser && chatUserEmail && (
              <Chatbot chatUserEmail={chatUserEmail} />
            )}
          </div>
        </div>
      ) : (
        <UserScreen
          setChatUserEmail={setChatUserEmail} // old mode still supported
          setPreviewUser={setPreviewUser} // new mode supported
        />
      )}
    </div>
  );
};

UserManagement.propTypes = {
  chatUserEmail: PropTypes.string,
  setChatUserEmail: PropTypes.func.isRequired,
  previewUser: PropTypes.object,
  setPreviewUser: PropTypes.func.isRequired,
};

export default UserManagement;
