import PropTypes from 'prop-types';
import React, { useState } from 'react';

import ChatBox from './ChatBox.jsx';
import FilterSection from './FilterSection.jsx';
import InputBox from './InputBox.jsx';
import WelcomeScreen from './WelcomeScreen.jsx';
import './ChatArea.css';

/**
 * ChatArea Component
 * -----------------
 * Handles chat functionality for both:
 *   - Persistent chat sessions
 *   - Temporary (scratchpad) chat sessions
 * Features:
 *   - FilterSection always visible, temporary mode hides filters automatically
 *   - Supports text and file input with type restrictions
 *   - Creates temporary session with welcome message
 *   - Switches back to persistent session when temporary mode is turned off
 */
export default function ChatArea({
  chatStarted,
  setChatStarted,
  currentSession,
  createSessionFromMessage,
  addMessageToSession,
  setCurrentSessionId,
  handleTemporaryChatToggle,
}) {
  // ✅ This is the single source of truth for Temporary Mode
  const [isTemporary, setIsTemporary] = useState(false);

  /**
   * Handle toggle of Temporary Chat checkbox
   */
  const handleTemporaryToggle = (checked) => {
    // ✅ Immediately update local state
    setIsTemporary(checked);

    // ✅ Notify parent if needed
    if (typeof handleTemporaryChatToggle === 'function') {
      handleTemporaryChatToggle(checked);
    }

    // ✅ Reset chat session if switching to temporary
    if (checked) {
      setCurrentSessionId('TEMP');
    } else {
      setCurrentSessionId(null);
    }
  };

  /**
   * Handle user input submission
   */
  const handleUserMessage = (input) => {
    const safeText = typeof input === 'string' ? input : input.text || '';
    const safeFile =
      typeof input === 'object' && input.file ? input.file : null;

    // ✅ Validate file type
    if (safeFile) {
      const allowedExtensions = isTemporary
        ? ['pdf', 'doc', 'docx'] // Temporary mode: only docs
        : ['png', 'jpg', 'jpeg', 'gif', 'webp']; // Persistent mode: images
      const fileExt = safeFile.name.split('.').pop().toLowerCase();

      if (!allowedExtensions.includes(fileExt)) {
        alert(
          `Invalid file type. Allowed: ${allowedExtensions
            .join(', ')
            .toUpperCase()}`
        );
        return;
      }
    }

    const currentTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg = {
      type: 'user',
      text: safeText,
      file: safeFile,
      time: currentTime,
    };

    const botMsg = {
      type: 'bot',
      id: Date.now(),
      text: `Echo: ${safeText}`,
      time: currentTime,
      source: 'Dummy Source',
      followups: [],
    };

    if (isTemporary) {
      // ✅ Always isolated scratchpad session
      createSessionFromMessage(safeText, userMsg, botMsg, true);
      setCurrentSessionId('TEMP');
    } else if (currentSession) {
      // ✅ Append to active persistent session
      addMessageToSession(currentSession.id, userMsg, botMsg);
    } else {
      // ✅ Create new persistent session
      createSessionFromMessage(safeText, userMsg, botMsg, false);
    }

    if (!chatStarted) {
      setChatStarted(true);
    }
  };

  return (
    <div className="chat-area">
      {/* Filter Section */}
      <FilterSection
        isTemporary={isTemporary}
        onTemporaryToggle={handleTemporaryToggle}
      />

      {/* Chat Box / Welcome Screen */}
      {chatStarted && currentSession ? (
        <ChatBox messages={currentSession.messages} />
      ) : (
        <WelcomeScreen isTemporary={isTemporary} />
      )}

      {/* Input Box */}
      <InputBox
        className="input-box"
        isTemporary={isTemporary}
        setIsTemporary={setIsTemporary}
        onSend={handleUserMessage}
      />
    </div>
  );
}

ChatArea.propTypes = {
  chatStarted: PropTypes.bool.isRequired,
  setChatStarted: PropTypes.func.isRequired,
  currentSession: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    title: PropTypes.string,
    messages: PropTypes.arrayOf(PropTypes.object),
  }),
  createSessionFromMessage: PropTypes.func.isRequired,
  addMessageToSession: PropTypes.func.isRequired,
  setCurrentSessionId: PropTypes.func.isRequired,
  handleTemporaryChatToggle: PropTypes.func, // ✅ Added this prop validation
};
