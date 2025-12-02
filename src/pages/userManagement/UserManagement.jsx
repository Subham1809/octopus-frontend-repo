import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import { FiArrowLeft } from 'react-icons/fi';

import UserScreen from './components/UserScreen.jsx';
import Chatbot from '../chatbot/chatbot.jsx';
import './UserManagement.css';

const UserManagement = ({ chatUserEmail, setChatUserEmail }) => {
  const [showEmbeddedChat, setShowEmbeddedChat] = useState(false);

  useEffect(() => {
    if (chatUserEmail) {
      setShowEmbeddedChat(true);
    }
  }, [chatUserEmail]);

  const handleBackToUsers = () => {
    setShowEmbeddedChat(false);
    setChatUserEmail(null);
  };

  return (
    <div className="chat-wrapper um-embedded-chat">
      {showEmbeddedChat && chatUserEmail ? (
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
            <Chatbot chatUserEmail={chatUserEmail} />
          </div>
        </div>
      ) : (
        <UserScreen setChatUserEmail={setChatUserEmail} />
      )}
    </div>
  );
};

UserManagement.propTypes = {
  chatUserEmail: PropTypes.string,
  setChatUserEmail: PropTypes.func.isRequired,
};

export default UserManagement;
