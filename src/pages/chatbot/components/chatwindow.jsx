// ChatWindow.jsx
import PropTypes from 'prop-types';
import React, { useState, useCallback, useMemo, useEffect } from 'react';

import ChatArea, { filterGuard } from './ChatArea.jsx';
import {
  TEMP_SESSION_ID,
  TEMP_SESSION_TITLE,
  EMPTY_FILTERS,
} from '../chatbot.constants.js';
import {
  resolveNextMessages,
  normalizeBackendMessages,
  deriveTitle,
  updateOrInsertSession,
  extractFilter,
  mapFilter,
  pairMessagesByTurn,
} from './ChatWindow.helpers.js';
import HistorySidebar from './HistorySidebar.jsx';
import './chatwindow.css';

function shouldBlockSessionAppend(isHydratingRef) {
  return isHydratingRef.current === true;
}

function canAppendToExistingSession(existingSessionId, sessionLiveMessages) {
  return (
    Boolean(existingSessionId) &&
    existingSessionId !== TEMP_SESSION_ID &&
    sessionLiveMessages?.[existingSessionId]?.length > 0
  );
}

export default function ChatWindow({ previewUser }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [chatSessions, setChatSessions] = useState([]);
  const [temporarySession, setTemporarySession] = useState(null);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [chatStarted, setChatStarted] = useState(false);
  const [sessionLiveMessages, setSessionLiveMessages] = useState({});
  const [sessionFilters, setSessionFilters] = useState({});
  const [chatResetKey, setChatResetKey] = useState(0);

  const [activeFilters, setActiveFilters] = useState(EMPTY_FILTERS);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [isTemporary, setIsTemporary] = useState(false);
  const [isBotStreaming, setIsBotStreaming] = useState(false);

  const toggleSidebar = useCallback(() => setSidebarOpen((p) => !p), []);
  const switchingFromTemp = React.useRef(false);
  const isHydratingFromHistoryRef = React.useRef(false);
  const activeWriteSessionIdRef = React.useRef(null);
  const isBotStreamingRef = React.useRef(false);

  useEffect(() => {
    activeWriteSessionIdRef.current = currentSessionId;
  }, [currentSessionId]);

  /* -----------------------------------------------------------------------------------------
     PATCH 1: FULL FILTER RESET on "New Chat" with localStorage cleanup
  -------------------------------------------------------------------------------------------- */
  const startNewChat = useCallback(() => {
    // Clear current session context
    setCurrentSessionId(null);
    setChatStarted(false);
    setTemporarySession(null);
    setIsTemporary(false);

    // Reset filters globally
    setActiveFilters(EMPTY_FILTERS);

    // Remove temp session messages
    setSessionLiveMessages((p) => {
      const n = { ...p };
      delete n[TEMP_SESSION_ID];
      return n;
    });

    // Optionally clear persisted session id
    localStorage.removeItem('currentSessionId');

    //  Force ChatArea + FilterSection + InputBox to remount fresh
    setChatResetKey((prev) => prev + 1);
  }, []);

  const resetChatUI = useCallback(() => {
    setActiveFilters(EMPTY_FILTERS);
    setCurrentSessionId(null);
    setChatStarted(false);
    setTemporarySession(null);
    setIsTemporary(false);

    // Trigger ChatArea remount
    setChatResetKey((prev) => prev + 1);
  }, []);

  /* ---------------- persist and restore session id ---------------- */
  useEffect(() => {
    if (currentSessionId) {
      localStorage.setItem('currentSessionId', currentSessionId);
    } else {
      localStorage.removeItem('currentSessionId');
    }
  }, [currentSessionId]);

  useEffect(() => {
    setCurrentSessionId(null);
    setChatStarted(false);
    localStorage.removeItem('currentSessionId');
  }, []);

  useEffect(() => {
    const savedSessionId = localStorage.getItem('currentSessionId');
    if (savedSessionId) {
      setCurrentSessionId(savedSessionId);
      setChatStarted(true);
    }
  }, []);

  //  React when admin clicks "View User"
  useEffect(() => {
    if (!previewUser) {
      return;
    }

    setCurrentSessionId(null);
    setChatStarted(false);

    setActiveFilters(EMPTY_FILTERS);
  }, [previewUser]);

  // ALWAYS keep activeWriteSessionIdRef in sync with UI session
  useEffect(() => {
    //  Do NOT move write target while bot is still streaming
    if (
      currentSessionId &&
      !isHydratingFromHistoryRef.current &&
      !isBotStreamingRef.current
    ) {
      activeWriteSessionIdRef.current = currentSessionId;
    }
  }, [currentSessionId]);

  useEffect(() => {
    let raf;

    const sync = () => {
      setIsBotStreaming(isBotStreamingRef.current === true);
      raf = requestAnimationFrame(sync);
    };

    sync();
    return () => cancelAnimationFrame(raf);
  }, []);

  const createSessionFromMessage = useCallback(
    (userMessage, userMsgObj, _b, isTemp = false) => {
      //  NEW: prevent leakage during session switch / hydration
      if (shouldBlockSessionAppend(isHydratingFromHistoryRef)) {
        return currentSessionId;
      }

      if (isTemp) {
        setTemporarySession(
          (p) =>
            p || {
              id: TEMP_SESSION_ID,
              title: TEMP_SESSION_TITLE,
              isTemporary: true,
            }
        );
        setSessionLiveMessages((p) => ({
          ...p,
          [TEMP_SESSION_ID]: [...(p[TEMP_SESSION_ID] || []), userMsgObj],
        }));
        setCurrentSessionId(TEMP_SESSION_ID);
        return TEMP_SESSION_ID;
      }

      const existingSessionId = currentSessionId;

      const isTempExisting =
        existingSessionId === TEMP_SESSION_ID ||
        currentSessionId === TEMP_SESSION_ID;

      if (isTempExisting) {
        localStorage.removeItem('currentSessionId');
      }

      if (canAppendToExistingSession(existingSessionId, sessionLiveMessages)) {
        activeWriteSessionIdRef.current = existingSessionId;
        const safeUserMsg = { ...userMsgObj };

        setSessionLiveMessages((p) => ({
          ...p,
          [existingSessionId]: [...(p[existingSessionId] || []), safeUserMsg],
        }));

        setChatSessions((prev) =>
          prev.map((s) =>
            s.id === existingSessionId
              ? {
                  ...s,
                  messagesCount: (s.messagesCount || 0) + 1,
                  lastTs: Math.floor(Date.now() / 1000),
                }
              : s
          )
        );

        localStorage.setItem('currentSessionId', existingSessionId);
        return existingSessionId;
      }

      const id = crypto.randomUUID();
      const epochSec = Math.floor(Date.now() / 1000);
      const trimmedMsg = userMessage.trim();
      const title =
        trimmedMsg.length > 60 ? `${trimmedMsg.slice(0, 60)}…` : trimmedMsg;

      const newSession = {
        id,
        title,
        isTemporary: false,
        lastTs: epochSec,
        messagesCount: 1,
        fullMessages: [{ QUERY_TEXT: trimmedMsg, _ts: epochSec }],
      };

      setChatSessions((prev) => [newSession, ...prev]);
      const safeUserMsg = { ...userMsgObj };

      setSessionLiveMessages((p) => ({ ...p, [id]: [safeUserMsg] }));

      activeWriteSessionIdRef.current = id;
      setCurrentSessionId(id);
      localStorage.setItem('currentSessionId', id);
      return id;
    },
    [currentSessionId, sessionLiveMessages]
  );

  const addMessageToSession = useCallback(
    (_sessionId, userMsgObj, botMsgObj, options = {}) => {
      const sessionId = String(
        _sessionId || activeWriteSessionIdRef.current || ''
      );

      if (!sessionId || isHydratingFromHistoryRef.current) {
        return;
      }

      if (botMsgObj) {
        isBotStreamingRef.current = true;
      }

      if (botMsgObj?.finalActivityId || botMsgObj?.activityId) {
        // final chunk heuristics (good enough)
        isBotStreamingRef.current = false;
      }

      if (options?.resetSession && sessionId === TEMP_SESSION_ID) {
        setSessionLiveMessages((prev) => {
          const clone = { ...prev };
          clone[TEMP_SESSION_ID] = [];
          return clone;
        });
        setTemporarySession(null);
        return;
      }

      setSessionLiveMessages((prev) => {
        const base = [...(prev[sessionId] || [])];

        const resolved = resolveNextMessages(
          base,
          userMsgObj,
          botMsgObj,
          options
        );

        //  CRITICAL: break shared object references
        const safeResolved = resolved.map((m) => ({ ...m }));

        return { ...prev, [sessionId]: safeResolved };
      });

      if (sessionId === TEMP_SESSION_ID) {
        setTemporarySession(
          (p) =>
            p || {
              id: TEMP_SESSION_ID,
              title: TEMP_SESSION_TITLE,
              isTemporary: true,
            }
        );
      }
    },
    []
  );

  const deleteSession = useCallback(
    (sessionId) => {
      setChatSessions((p) => p.filter((s) => s.id !== sessionId));
      setSessionLiveMessages((p) => {
        const n = { ...p };
        delete n[sessionId];
        return n;
      });

      if (currentSessionId === sessionId) {
        setCurrentSessionId(null);
        setChatStarted(false);
        localStorage.removeItem('currentSessionId');
      }
    },
    [currentSessionId]
  );

  const currentSession = useMemo(
    () =>
      currentSessionId === TEMP_SESSION_ID
        ? temporarySession
        : chatSessions.find((s) => s.id === currentSessionId) || null,
    [currentSessionId, temporarySession, chatSessions]
  );

  const liveMessages = useMemo(
    () => sessionLiveMessages[currentSessionId] || [],
    [sessionLiveMessages, currentSessionId]
  );

  const stopTypingOnMessage = useCallback((sid, mid) => {
    setSessionLiveMessages((p) => {
      const base = [...(p[sid] || [])];
      return {
        ...p,
        [sid]: base.map((m) =>
          m.id === mid ? { ...m, animateTyping: false } : m
        ),
      };
    });
  }, []);

  const setCurrentSessionIdWithMessages = useCallback(
    (sessionId, backendMessages) => {
      //  HARD RESET live messages for this session BEFORE hydration
      setSessionLiveMessages((prev) => ({
        ...prev,
        [String(sessionId)]: [],
      }));

      if (Array.isArray(backendMessages) && backendMessages.length > 0) {
        const mapped = normalizeBackendMessages(backendMessages);
        const derivedTitle = deriveTitle(mapped);

        setChatSessions((prev) =>
          updateOrInsertSession(
            prev,
            sessionId,
            derivedTitle,
            mapped,
            backendMessages
          )
        );

        const orderedMessages = pairMessagesByTurn(mapped);

        setSessionLiveMessages((prev) => ({
          ...prev,
          [String(sessionId)]: orderedMessages,
        }));
      }

      localStorage.removeItem('activeFilters');
      setCurrentSessionId(String(sessionId));
      setChatStarted(true);
      localStorage.setItem('currentSessionId', String(sessionId));
    },
    []
  );

  const loadBackendSession = useCallback(
    async (sessionId, backendMessages) => {
      activeWriteSessionIdRef.current = String(sessionId);
      isHydratingFromHistoryRef.current = true;

      // HARD RESET live messages
      setSessionLiveMessages((prev) => ({
        ...prev,
        [String(sessionId)]: [],
      }));

      try {
        let messages = backendMessages;

        //  FETCH IF NOT PROVIDED (this is the missing link)
        if (!Array.isArray(messages)) {
          const userData = JSON.parse(localStorage.getItem('user') || '{}');
          const backendToken = userData?.backendToken;
          const baseUrl = process.env.REACT_APP_API_BASE_URL;

          if (!backendToken || !baseUrl) {
            return;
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
            return;
          }

          const data = await res.json();
          messages = data?.data?.chats || [];
        }

        //  EXISTING LOGIC (unchanged)
        const filterObj = extractFilter(messages);
        if (filterObj) {
          const mapped = mapFilter(filterObj);
          setActiveFilters(EMPTY_FILTERS);
          filterGuard.skip = true;

          setSessionFilters((prev) => ({
            ...prev,
            [sessionId]: mapped,
          }));

          setActiveFilters(mapped);
        }

        setCurrentSessionIdWithMessages(sessionId, messages);
      } finally {
        requestAnimationFrame(() => {
          isHydratingFromHistoryRef.current = false;
          setSessionLoading(false);
        });
      }
    },
    [setCurrentSessionIdWithMessages]
  );

  const handleTemporaryChatToggle = useCallback(
    (nextIsTemp) => {
      setActiveFilters(EMPTY_FILTERS);
      localStorage.removeItem('activeFilters');

      if (nextIsTemp) {
        //  ENTER TEMP CHAT
        setIsTemporary(true);
        setChatStarted(false); // allow welcome message
        setCurrentSessionId(TEMP_SESSION_ID);

        setTemporarySession({
          id: TEMP_SESSION_ID,
          title: TEMP_SESSION_TITLE,
          isTemporary: true,
          messages: [],
        });
      } else {
        //  EXIT TEMP CHAT
        setIsTemporary(false);
        setTemporarySession(null);

        if (currentSessionId) {
          setSessionFilters((prev) => {
            const clone = { ...prev };
            delete clone[currentSessionId];
            return clone;
          });
        }
      }
    },
    [currentSessionId]
  );

  const handleActiveFiltersUpdate = useCallback(
    (next) => {
      const safeNext = next || {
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

      setActiveFilters(safeNext);

      if (currentSessionId && currentSessionId !== TEMP_SESSION_ID) {
        setSessionFilters((prev) => ({
          ...prev,
          [currentSessionId]: safeNext,
        }));
      }
    },
    [currentSessionId]
  );

  const exitTemporaryModeHandler = useCallback(() => {
    // Always mark temp mode as off
    setIsTemporary(false);

    // Always remove temp session data
    setTemporarySession(null);

    setSessionLiveMessages((p) => {
      const n = { ...p };
      delete n[TEMP_SESSION_ID];
      return n;
    });

    setActiveFilters(EMPTY_FILTERS);

    // ⭐ If switching to a real session → skip ONLY the UI reset
    if (switchingFromTemp.current) {
      return; // Skip clearing currentSessionId + chatStarted
    }

    // ⭐ Normal behaviour: truly exiting temp mode
    if (currentSessionId === TEMP_SESSION_ID) {
      setCurrentSessionId(null);
      setChatStarted(false);
    }
  }, [currentSessionId]);

  return (
    <div className="chat-window">
      <HistorySidebar
        chatSessions={chatSessions}
        className="historySidebar_Container"
        currentSessionId={currentSessionId}
        deleteSession={deleteSession}
        exitTemporaryMode={exitTemporaryModeHandler}
        isOpen={sidebarOpen}
        isPreviewMode={!!previewUser}
        previewEmail={previewUser?.id || null}
        previewUser={previewUser}
        resetChatUI={resetChatUI}
        setActiveFilters={setActiveFilters}
        setChatSessions={setChatSessions}
        setCurrentSessionId={loadBackendSession}
        setSessionLoading={setSessionLoading}
        startNewChat={startNewChat}
        switchingFromTemp={switchingFromTemp}
        toggleSidebar={toggleSidebar}
        isHydratingFromHistoryRef={isHydratingFromHistoryRef}
        setSessionLiveMessages={setSessionLiveMessages}
        setChatResetKey={setChatResetKey}
        // setHasSelectedSession={setHasSelectedSession}
      />

      <ChatArea
        activeFilters={
          currentSessionId === TEMP_SESSION_ID
            ? activeFilters
            : sessionFilters[currentSessionId] || activeFilters
        }
        addMessageToSession={addMessageToSession}
        chatStarted={chatStarted}
        createSessionFromMessage={createSessionFromMessage}
        currentSession={currentSession}
        currentSessionId={currentSessionId}
        disableInput={Boolean(previewUser)}
        handleTemporaryChatToggle={handleTemporaryChatToggle}
        isPreviewMode={Boolean(previewUser)}
        isSessionLoading={sessionLoading}
        isTemporary={isTemporary}
        isBotStreaming={isBotStreaming}
        activeWriteSessionIdRef={activeWriteSessionIdRef}
        key={chatResetKey} //  force full remount on New Chat
        liveMessages={liveMessages}
        previewUser={previewUser}
        setActiveFilters={handleActiveFiltersUpdate}
        setChatStarted={setChatStarted}
        setCurrentSessionId={setCurrentSessionId}
        setIsTemporary={setIsTemporary}
        onTypingComplete={(id) => stopTypingOnMessage(currentSessionId, id)}
      />
    </div>
  );
}

ChatWindow.propTypes = {
  previewUser: PropTypes.object,
  resetChatUI: PropTypes.func,
};
