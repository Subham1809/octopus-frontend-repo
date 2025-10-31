import PropTypes from 'prop-types';
import React, { useState, useEffect } from 'react';

import ChatBox from './ChatBox.jsx';
import FilterSection from './FilterSection.jsx';
import InputBox from './InputBox.jsx';
import WelcomeScreen from './WelcomeScreen.jsx';
import './ChatArea.css';

export default function ChatArea({
  chatStarted,
  setChatStarted,
  currentSessionId,
  setCurrentSessionId,
  createSessionFromMessage,
  addMessageToSession,
  handleTemporaryChatToggle,
  activeFilters,
  setActiveFilters,
}) {
  const [isTemporary, setIsTemporary] = useState(false);

  useEffect(() => {
    if (currentSessionId && currentSessionId !== 'TEMP') {
      setChatStarted(true);
    }
  }, [currentSessionId, setChatStarted]);

  const handleTemporaryToggle = (checked) => {
    setIsTemporary(checked);
    handleTemporaryChatToggle?.(checked);
    setCurrentSessionId(checked ? 'TEMP' : null);
  };

  const handleUserMessage = (input) => {
    const safeText = typeof input === 'string' ? input : input.text || '';
    const safeFile =
      typeof input === 'object' && input.file ? input.file : null;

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
      createSessionFromMessage(safeText, userMsg, botMsg, true);
      setCurrentSessionId('TEMP');
    } else {
      if (currentSessionId) {
        addMessageToSession(currentSessionId, userMsg, botMsg);
      } else {
        createSessionFromMessage(safeText, userMsg, botMsg, false);
      }
    }

    if (!chatStarted) {
      setChatStarted(true);
    }
  };

  return (
    <div className="chat-area">
      {/* Filters */}
      <FilterSection
        filters={activeFilters}
        isTemporary={isTemporary}
        onFiltersChange={setActiveFilters}
        onTemporaryToggle={handleTemporaryToggle}
      />

      {/* Chat content */}
      {currentSessionId && currentSessionId !== 'TEMP' ? (
        <ChatBox currentSessionId={currentSessionId} />
      ) : (
        <WelcomeScreen isTemporary={isTemporary} />
      )}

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
  currentSessionId: PropTypes.string,
  setCurrentSessionId: PropTypes.func.isRequired,
  createSessionFromMessage: PropTypes.func.isRequired,
  addMessageToSession: PropTypes.func.isRequired,
  handleTemporaryChatToggle: PropTypes.func,
  activeFilters: PropTypes.object,
  setActiveFilters: PropTypes.func,
};
