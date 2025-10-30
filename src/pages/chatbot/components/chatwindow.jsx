import React, { useState } from 'react';

import ChatArea from './ChatArea.jsx';
import HistorySidebar from './HistorySidebar.jsx';
import './chatwindow.css';

/**
 * Main Chat Window Component
 * - Manages chat sessions (persistent + temporary)
 * - Handles sidebar state and session switching
 */
export default function ChatWindow() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [chatSessions, setChatSessions] = useState([]); // Persistent sessions
  const [temporarySession, setTemporarySession] = useState(null); // Scratchpad session
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [chatStarted, setChatStarted] = useState(false);
  const [activeFilters, setActiveFilters] = useState({});

  /**
   * Toggle sidebar open/close
   */
  const toggleSidebar = () => {
    setSidebarOpen((prev) => !prev);
  };

  /**
   * Start a new persistent chat session from sidebar
   * - Clears temporary session if exists
   */
  const startNewChat = () => {
    setCurrentSessionId(null);
    setChatStarted(false);
    setTemporarySession(null); // Remove temporary session

    // Reset filters to default
    setActiveFilters({
      businessUnit: '',
      fleet: '',
      vessel: '',
      documentType: '',
    });
  };

  /**
   * Create or update a chat session from first message
   * @param {string} userMessage
   * @param {object} userMsgObj
   * @param {object} botMsgObj
   * @param {boolean} isTemporary
   */
  const createSessionFromMessage = (
    userMessage,
    userMsgObj,
    botMsgObj,
    isTemporary = false
  ) => {
    const buildMessages = (existingMessages = []) => {
      const messages = [...existingMessages];
      if (userMsgObj) {
        messages.push(userMsgObj);
      }
      if (botMsgObj) {
        messages.push(botMsgObj);
      }
      return messages;
    };

    if (isTemporary) {
      setTemporarySession((prev) => {
        if (prev) {
          return {
            ...prev,
            messages: buildMessages(prev.messages),
          };
        }

        return {
          id: 'TEMP',
          title: 'Temporary Chat',
          messages: buildMessages(),
          isTemporary: true,
        };
      });

      setCurrentSessionId('TEMP');
      return;
    }

    const newSession = {
      id: Date.now(),
      title:
        userMessage.length > 30
          ? `${userMessage.slice(0, 30)}...`
          : userMessage,
      messages: buildMessages(),
      isTemporary: false,
    };

    setChatSessions((prev) => [...prev, newSession]);
    setCurrentSessionId(newSession.id);
  };

  /**
   * Append message(s) to the active session
   * @param {string|number} sessionId
   * @param {object} userMsgObj
   * @param {object} botMsgObj
   */
  const addMessageToSession = (sessionId, userMsgObj, botMsgObj) => {
    if (sessionId === 'TEMP' && temporarySession) {
      setTemporarySession((prev) => ({
        ...prev,
        messages: [...prev.messages, userMsgObj, botMsgObj],
      }));
    } else {
      setChatSessions((prev) =>
        prev.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                messages: [...session.messages, userMsgObj, botMsgObj],
              }
            : session
        )
      );
    }
  };

  /**
   * Delete session (persistent)
   * @param {number} sessionId
   */
  const deleteSession = (sessionId) => {
    setChatSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (currentSessionId === sessionId) {
      setCurrentSessionId(null);
      setChatStarted(false);
    }
  };

  // Current session selection (temporary session gets precedence)
  const currentSession =
    currentSessionId === 'TEMP'
      ? temporarySession
      : chatSessions.find((s) => s.id === currentSessionId) || null;

  /**
   * Handle toggle of temporary chat mode
   * @param {boolean} enabled
   */
  const handleTemporaryChatToggle = (enabled) => {
    if (enabled) {
      // Start a fresh temporary chat
      setTemporarySession({
        id: 'TEMP',
        title: 'Temporary Chat',
        messages: [],
        isTemporary: true,
      });
      setCurrentSessionId('TEMP');
      setChatStarted(false);
    } else {
      // Clear the temporary chat completely
      setTemporarySession(null);
      setCurrentSessionId(null);
      setChatStarted(false);
    }
  };

  return (
    <div className="chat-window">
      <HistorySidebar
        chatSessions={chatSessions}
        className="historySidebar_Container"
        currentSessionId={currentSessionId}
        deleteSession={deleteSession}
        isOpen={sidebarOpen}
        setCurrentSessionId={setCurrentSessionId}
        startNewChat={startNewChat}
        toggleSidebar={toggleSidebar}
        setActiveFilters={setActiveFilters}
      />
      <ChatArea
        addMessageToSession={addMessageToSession}
        chatStarted={chatStarted}
        createSessionFromMessage={createSessionFromMessage}
        currentSessionId={currentSessionId}
        currentSession={currentSession}
        handleTemporaryChatToggle={handleTemporaryChatToggle}
        setChatStarted={setChatStarted}
        setCurrentSessionId={setCurrentSessionId}
        activeFilters={activeFilters}
        setActiveFilters={setActiveFilters}
      />
    </div>
  );
}
