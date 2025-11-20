import React, { useState, useCallback, useMemo, useEffect } from 'react';
import ChatArea from './ChatArea.jsx';
import HistorySidebar from './HistorySidebar.jsx';
import './chatwindow.css';

const TEMP_SESSION_ID = 'TEMP';
const TEMP_SESSION_TITLE = 'Temporary Chat';
const EMPTY_FILTERS = Object.freeze({
  businessUnit: '',
  fleet: '',
  vessel: '',
  documentType: '',
});

/* ---------------------- helpers ---------------------- */
const lastIndex = (arr, predicate) => {
  for (let i = arr.length - 1; i >= 0; i -= 1) {
    if (predicate(arr[i], i, arr)) return i;
  }
  return -1;
};

const appendMessages = (messages, userMsgObj, botMsgObj) => {
  const additions = [];
  if (userMsgObj) additions.push(userMsgObj);
  if (botMsgObj) additions.push(botMsgObj);
  return [...messages, ...additions];
};

/* ---------------------- merge helpers ---------------------- */
function attachImagesToLastBot(messages, images) {
  const idx = lastIndex(messages, (m) => m && m.type === 'bot');
  if (idx === -1) return null;
  const msg = messages[idx];
  return [
    ...messages.slice(0, idx),
    {
      ...msg,
      images: [...(msg.images || []), ...images],
      loadingImages: false,
    },
    ...messages.slice(idx + 1),
  ];
}

function mergeBotByText(messages, botMsg) {
  if (!botMsg?.text) return null;
  const idx = lastIndex(
    messages,
    (m) => m && m.type === 'bot' && m.text === botMsg.text
  );
  if (idx === -1) return null;
  const msg = messages[idx];
  return [
    ...messages.slice(0, idx),
    { ...msg, ...botMsg, loadingImages: false },
    ...messages.slice(idx + 1),
  ];
}

/* ---------------------- main resolver ---------------------- */
function hasVisiblePayload(m) {
  return Boolean(
    (m?.text && m.text.trim()) ||
      (Array.isArray(m?.images) && m.images.length) ||
      (Array.isArray(m?.sources) && m.sources.length) ||
      (Array.isArray(m?.followups) && m.followups.length)
  );
}

function resolveNextMessages(base, userMsgObj, botMsgObj, options = {}) {
  const list = Array.isArray(base) ? base : [];

  //   User message → append
  if (userMsgObj) {
    return [...list, userMsgObj, ...(botMsgObj ? [botMsgObj] : [])];
  }

  // if no bot message → skip
  if (!botMsgObj) return list;

  //   Use correlationId ONLY for merging stream chunks
  const mergeKey =
    botMsgObj.correlationId || botMsgObj.activityId || botMsgObj.id;

  const idx = list.findIndex(
    (m) => m.type === 'bot' && m.correlationId === mergeKey
  );

  //   Case 1 → Merge into SAME bubble
  if (idx !== -1) {
    const existing = list[idx];

    const merged = {
      ...existing,

      //   Keep REAL DirectLine ids
      id: botMsgObj.id || existing.id,
      activityId: botMsgObj.activityId || existing.activityId,

      //   channelMessageId is ALWAYS the bot activity id
      channelMessageId:
        existing.channelMessageId || botMsgObj.activityId || botMsgObj.id,

      //   correlation id for future merges
      correlationId: botMsgObj.correlationId || existing.correlationId,

      // merge content
      text: botMsgObj.text || existing.text,
      images: [...(existing.images || []), ...(botMsgObj.images || [])],
      sources: [...(existing.sources || []), ...(botMsgObj.sources || [])],
      followups: [
        ...(existing.followups || []),
        ...(botMsgObj.followups || []),
      ],

      loading: false,
      animateTyping: false,
    };

    return [...list.slice(0, idx), merged, ...list.slice(idx + 1)];
  }

  //   Case 2 → NEW bubble (first chunk of reply)
  return [
    ...list,
    {
      ...botMsgObj,

      //   MUST attach DirectLine activity id here
      id: botMsgObj.id,
      activityId: botMsgObj.activityId,

      //   this is what ChatBox uses in keys, but it’s still the bot id
      channelMessageId: botMsgObj.activityId || botMsgObj.id,

      //   correlation key for future chunks
      correlationId: mergeKey,

      loading: false,
      animateTyping: false,
    },
  ];
}

/* ---------------------- time + text utils ---------------------- */
function parseEpochOrDateString(ts, qDate, qTime) {
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts * 1000;
  if (typeof qDate === 'string' && typeof qTime === 'string') {
    const [dd, mm, yyyy] = qDate.split('-').map(Number);
    const [hh, min, ss] = qTime.split(':').map(Number);
    if ([dd, mm, yyyy, hh, min].every(Number.isFinite))
      return new Date(yyyy, mm - 1, dd, hh, min, ss || 0).getTime();
  }
  return Date.now();
}

function toDisplayTime(ms) {
  return new Date(ms).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function pickFirstString(obj, keys) {
  for (const k of keys) {
    const v = obj?.[k];
    if (typeof v === 'string' && v.trim() !== '') return v.trim();
  }
  return '';
}

function mapRecordToMessages(m) {
  const when = parseEpochOrDateString(m?._ts, m?.QUERY_DATE, m?.QUERY_TIME);
  const time = toDisplayTime(when);

  const userText = pickFirstString(m, [
    'QUERY_TEXT',
    'USER_QUERY',
    'USER_INPUT',
    'QUESTION',
    'PROMPT',
    'QUERY',
  ]);
  const botText = pickFirstString(m, ['BOT_RESPONSE', 'BOT_TEXT', 'RESPONSE']);
  const images = Array.isArray(m?.IMAGES)
    ? m.IMAGES
    : typeof m?.IMAGES === 'string' && m.IMAGES.trim()
      ? [m.IMAGES.trim()]
      : [];
  const sources = Array.isArray(m?.SOURCES) ? m.SOURCES : [];
  const followups = Array.isArray(m?.FOLLOW_UPS)
    ? m.FOLLOW_UPS
    : Array.isArray(m?.FOLLOWUPS)
      ? m.FOLLOWUPS
      : [];

  const out = [];
  if (userText) {
    out.push({
      id: `${m?.MESSAGE_ID || crypto.randomUUID()}__user`,
      type: 'user',
      text: userText,
      time,
      _when: when,
    });
  }
  if (botText) {
    out.push({
      id: `${m?.MESSAGE_ID || crypto.randomUUID()}__bot`,
      type: 'bot',
      text: botText,
      images,
      sources,
      followups,
      time,
      _when: when,
    });
  }
  return out;
}

function normalizeBackendMessages(list) {
  if (!Array.isArray(list)) return [];
  const msgs = [];
  for (const rec of list) msgs.push(...mapRecordToMessages(rec));
  return msgs.sort((a, b) =>
    a._when === b._when ? (a.type === 'user' ? -1 : 1) : a._when - b._when
  );
}

/* ---------------------- component ---------------------- */
export default function ChatWindow() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [chatSessions, setChatSessions] = useState([]);
  const [temporarySession, setTemporarySession] = useState(null);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [chatStarted, setChatStarted] = useState(false);
  const [sessionLiveMessages, setSessionLiveMessages] = useState({});
  const [activeFilters, setActiveFilters] = useState(EMPTY_FILTERS);

  const toggleSidebar = useCallback(() => setSidebarOpen((p) => !p), []);

  const startNewChat = useCallback(() => {
    setCurrentSessionId(null);
    setChatStarted(false);
    setTemporarySession(null);
    setActiveFilters(EMPTY_FILTERS);
    setSessionLiveMessages((p) => {
      const n = { ...p };
      delete n[TEMP_SESSION_ID];
      return n;
    });

    //   NEW: clear persisted session when starting new chat
    localStorage.removeItem('currentSessionId');
  }, []);

  //   NEW: persist and restore session id
  useEffect(() => {
    if (currentSessionId) {
      localStorage.setItem('currentSessionId', currentSessionId);
    }
  }, [currentSessionId]);

  useEffect(() => {
    const savedSessionId = localStorage.getItem('currentSessionId');
    if (savedSessionId) {
      setCurrentSessionId(savedSessionId);
      setChatStarted(true);
    }
  }, []);

  const createSessionFromMessage = useCallback(
    (userMessage, userMsgObj, _b, isTemp = false) => {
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

      //   NEW: reuse persisted session after refresh if available
      const existingSessionId =
        currentSessionId || localStorage.getItem('currentSessionId');

      if (
        existingSessionId &&
        sessionLiveMessages[existingSessionId]?.length > 0
      ) {
        setSessionLiveMessages((p) => ({
          ...p,
          [existingSessionId]: [...(p[existingSessionId] || []), userMsgObj],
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

        // persist reused id
        localStorage.setItem('currentSessionId', existingSessionId);
        return existingSessionId;
      }

      //   Case 2: new chat — create with first message title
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
      setSessionLiveMessages((p) => ({ ...p, [id]: [userMsgObj] }));
      setCurrentSessionId(id);
      localStorage.setItem('currentSessionId', id); //   persist new session
      console.log('  Created session:', id, title);
      return id;
    },
    [currentSessionId, sessionLiveMessages]
  );

  const addMessageToSession = useCallback(
    (sessionId, userMsgObj, botMsgObj, options = {}) => {
      //   RESET TEMP SESSION WHEN REQUESTED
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
        return { ...prev, [sessionId]: resolved };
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
        localStorage.removeItem('currentSessionId'); //   clear if deleted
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
      if (Array.isArray(backendMessages) && backendMessages.length) {
        const mapped = normalizeBackendMessages(backendMessages);

        const allUserMsgs = mapped.filter((m) => m.type === 'user');
        const firstUserMsg =
          allUserMsgs.length > 0
            ? allUserMsgs.reduce(
                (earliest, curr) =>
                  curr._when < earliest._when ? curr : earliest,
                allUserMsgs[0]
              )
            : null;

        const derivedTitle = firstUserMsg?.text
          ? firstUserMsg.text.length > 60
            ? `${firstUserMsg.text.slice(0, 60).trim()}…`
            : firstUserMsg.text.trim()
          : 'Untitled chat';

        console.log('🟣 Loaded session:', sessionId, derivedTitle);

        setChatSessions((prev) => {
          const exists = prev.some((s) => s.id === sessionId);
          if (exists) {
            return prev.map((s) =>
              s.id === sessionId && (!s.title || s.title === 'Untitled chat')
                ? { ...s, title: derivedTitle }
                : s
            );
          }
          return [
            {
              id: sessionId,
              title: derivedTitle,
              lastTs: Math.floor(Date.now() / 1000),
              messagesCount: mapped.filter((m) => m.type === 'user').length,
              fullMessages: backendMessages,
            },
            ...prev,
          ];
        });

        setSessionLiveMessages((p) => ({
          ...p,
          [String(sessionId)]: mapped,
        }));
      }

      setCurrentSessionId(String(sessionId));
      setChatStarted(true);
      localStorage.setItem('currentSessionId', String(sessionId)); //   persist on load
    },
    []
  );

  return (
    <div className="chat-window">
      <HistorySidebar
        chatSessions={chatSessions}
        setChatSessions={setChatSessions}
        className="historySidebar_Container"
        currentSessionId={currentSessionId}
        deleteSession={deleteSession}
        isOpen={sidebarOpen}
        setActiveFilters={setActiveFilters}
        setCurrentSessionId={setCurrentSessionIdWithMessages}
        startNewChat={startNewChat}
        toggleSidebar={toggleSidebar}
      />
      <ChatArea
        activeFilters={activeFilters}
        addMessageToSession={addMessageToSession}
        chatStarted={chatStarted}
        createSessionFromMessage={createSessionFromMessage}
        currentSession={currentSession}
        currentSessionId={currentSessionId}
        liveMessages={liveMessages}
        handleTemporaryChatToggle={() => {}}
        setActiveFilters={setActiveFilters}
        setChatStarted={setChatStarted}
        setCurrentSessionId={setCurrentSessionId}
        onTypingComplete={(id) => stopTypingOnMessage(currentSessionId, id)}
      />
    </div>
  );
}
