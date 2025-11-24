import React, { useState, useCallback, useMemo, useEffect } from 'react';

import ChatArea from './ChatArea.jsx';
import HistorySidebar from './HistorySidebar.jsx';

// import/order FIX: blank line between import groups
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
    if (predicate(arr[i], i, arr)) {
      return i;
    }
  }
  return -1;
};

/* eslint-disable no-unused-vars */
const appendMessages = (messages, userMsgObj, botMsgObj) => {
  const additions = [];
  if (userMsgObj) {
    additions.push(userMsgObj);
  }
  if (botMsgObj) {
    additions.push(botMsgObj);
  }
  return [...messages, ...additions];
};
/* eslint-enable no-unused-vars */

/* ---------------------- merge helpers ---------------------- */
/* eslint-disable no-unused-vars */
function attachImagesToLastBot(messages, images) {
  const idx = lastIndex(messages, (m) => m && m.type === 'bot');
  if (idx === -1) {
    return null;
  }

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
/* eslint-enable no-unused-vars */

/* eslint-disable no-unused-vars */
function mergeBotByText(messages, botMsgObj) {
  if (!botMsgObj?.text) {
    return null;
  }

  const idx = lastIndex(
    messages,
    (m) => m && m.type === 'bot' && m.text === botMsgObj.text
  );

  if (idx === -1) {
    return null;
  }

  const msg = messages[idx];
  return [
    ...messages.slice(0, idx),
    { ...msg, ...botMsgObj, loadingImages: false },
    ...messages.slice(idx + 1),
  ];
}
/* eslint-enable no-unused-vars */

/* eslint-disable no-unused-vars */
function hasVisiblePayload(m) {
  return Boolean(
    (m?.text && m.text.trim()) ||
      (Array.isArray(m?.images) && m.images.length > 0) ||
      (Array.isArray(m?.sources) && m.sources.length > 0) ||
      (Array.isArray(m?.followups) && m.followups.length > 0)
  );
}
/* ===============================================================
   SAFE HELPERS (Move these OUTSIDE your component/file top-level)
   =============================================================== */

/* ---------------- 1) Detect follow-up chunk ------------------- */
function rnm_isFollowUp(list, botMsgObj) {
  if (!botMsgObj || botMsgObj.type !== 'bot') {
    return false;
  }

  return list.some(
    (m) => m.type === 'bot' && m.correlationId === botMsgObj.correlationId
  );
}

/* ---------------- 2) Sanitize follow-up chunk ----------------- */
function rnm_sanitizeFollowUp(botMsgObj) {
  const hasImages =
    Array.isArray(botMsgObj.images) && botMsgObj.images.length > 0;

  const needsStripping =
    botMsgObj.text ||
    (botMsgObj.sources && botMsgObj.sources.length > 0) ||
    (botMsgObj.followups && botMsgObj.followups.length > 0);

  if (needsStripping) {
    return {
      ...botMsgObj,
      text: '',
      sources: [],
      followups: [],
      images: hasImages ? botMsgObj.images : [],
      animateTyping: false,
    };
  }

  return botMsgObj;
}

/* ---------------- 3) Merge with existing bot bubble ----------- */
function rnm_mergeBubble(existing, botMsgObj) {
  return {
    ...existing,
    id: existing.id, // preserve original DL id ALWAYS
    activityId: existing.activityId, // preserve original DL id ALWAYS
    channelMessageId: existing.channelMessageId || existing.id, // NEVER use activityId or correlationId
    correlationId: botMsgObj.correlationId || existing.correlationId,
    text: botMsgObj.text || existing.text,
    images: [...(existing.images || []), ...(botMsgObj.images || [])],
    sources: [...(existing.sources || []), ...(botMsgObj.sources || [])],
    followups: [...(existing.followups || []), ...(botMsgObj.followups || [])],
    loading: false,
    animateTyping: false,
  };
}

/* ---------------- 4) Create new bot bubble -------------------- */
function rnm_newBotBubble(botMsgObj, mergeKey) {
  return {
    ...botMsgObj,
    id: botMsgObj.id, // DirectLine id
    activityId: botMsgObj.id, // DirectLine id
    channelMessageId: botMsgObj.id, // DirectLine id only
    correlationId: mergeKey,
    loading: false,
    animateTyping: Boolean(botMsgObj.animateTyping),
  };
}

/* ===============================================================
   MAIN RESOLVER — complexity reduced from 40 → < 10
   =============================================================== */
function resolveNextMessages(base, userMsgObj, botMsgObj, options = {}) {
  const list = Array.isArray(base) ? base : [];

  /* -------- 1) User message → append directly -------- */
  if (userMsgObj) {
    return [...list, userMsgObj, ...(botMsgObj ? [botMsgObj] : [])];
  }

  /* -------- 2) FOLLOW-UP BOT CHUNK HANDLING ---------- */
  if (rnm_isFollowUp(list, botMsgObj)) {
    const hasImages =
      Array.isArray(botMsgObj.images) && botMsgObj.images.length > 0;

    //   FORCE disable animation on ALL follow-up chunks
    botMsgObj.animateTyping = false;

    //   Also remove any stale animateTyping inside previous msg
    delete botMsgObj.animateTyping;

    const cleaned = rnm_sanitizeFollowUp(botMsgObj);

    //   Ensure sanitized object also cannot restore animation
    cleaned.animateTyping = false;

    if (!hasImages) {
      return list;
    }

    botMsgObj = cleaned;
  }

  /* -------- 3) Nothing to append -------- */
  if (!botMsgObj) {
    return list;
  }

  /* -------- 4) Try MERGE with existing bubble -------- */
  const mergeKey = botMsgObj.activityId || botMsgObj.id;

  const idx = list.findIndex(
    (m) => m.type === 'bot' && m.correlationId === mergeKey
  );

  if (idx !== -1) {
    const merged = rnm_mergeBubble(list[idx], botMsgObj);
    return [...list.slice(0, idx), merged, ...list.slice(idx + 1)];
  }

  /* -------- 5) NEW bubble -------- */
  return [...list, rnm_newBotBubble(botMsgObj, mergeKey)];
}

/* ---------------------- time + text utils ---------------------- */
function parseEpochOrDateString(ts, qDate, qTime) {
  if (typeof ts === 'number' && Number.isFinite(ts)) {
    return ts * 1000;
  }

  if (typeof qDate === 'string' && typeof qTime === 'string') {
    const [dd, mm, yyyy] = qDate.split('-').map(Number);
    const [hh, min, ss] = qTime.split(':').map(Number);

    if ([dd, mm, yyyy, hh, min].every((v) => Number.isFinite(v))) {
      return new Date(yyyy, mm - 1, dd, hh, min, ss || 0).getTime();
    }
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
    if (typeof v === 'string' && v.trim() !== '') {
      return v.trim();
    }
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
      thumbFeedback: m?.THUMB_FEEDBACK || null,
    });
  }

  return out;
}

function normalizeBackendMessages(list) {
  if (!Array.isArray(list)) {
    return [];
  }

  const msgs = [];
  for (const rec of list) {
    msgs.push(...mapRecordToMessages(rec));
  }

  return msgs.sort((a, b) =>
    a._when === b._when ? (a.type === 'user' ? -1 : 1) : a._when - b._when
  );
}

/* ------------------------------------------------------------
   Shared helpers to reduce complexity
------------------------------------------------------------ */

/* Avoid duplicate literal */
const UNTITLED = 'Untitled chat';

/* Derive title without reduce + no-duplicate-string */
function getFirstUserMessage(mappedMessages) {
  let earliest = null;

  for (const msg of mappedMessages) {
    if (msg.type !== 'user') {
      continue;
    }

    if (!earliest || msg._when < earliest._when) {
      earliest = msg;
    }
  }
  return earliest;
}

function deriveTitle(mappedMessages) {
  const first = getFirstUserMessage(mappedMessages);

  if (!first?.text) {
    return UNTITLED;
  }

  const txt = first.text.trim();
  return txt.length > 60 ? `${txt.slice(0, 60)}…` : txt;
}

function updateOrInsertSession(
  prev,
  sessionId,
  title,
  mapped,
  backendMessages
) {
  let exists = false;

  const updated = prev.map((s) => {
    if (s.id === sessionId) {
      exists = true;

      if (!s.title || s.title === UNTITLED) {
        return { ...s, title };
      }
    }
    return s;
  });

  if (exists) {
    return updated;
  }

  return [
    {
      id: sessionId,
      title,
      lastTs: Math.floor(Date.now() / 1000),
      messagesCount: mapped.filter((m) => m.type === 'user').length,
      fullMessages: backendMessages,
    },
    ...prev,
  ];
}

/* FILTER helpers */
function extractFilter(backendMessages) {
  if (backendMessages?.[0]?.FILTER) {
    return backendMessages[0].FILTER;
  }
  if (backendMessages?.data?.FILTER) {
    return backendMessages.data.FILTER;
  }
  return null;
}

function mapFilter(filterObj) {
  return {
    businessUnit: filterObj?.BU?.name || '',
    businessUnitId: filterObj?.BU?.id || '',
    fleet: filterObj?.Fleet?.name || '',
    fleetPath: filterObj?.Fleet?.path || '',
    vessel: filterObj?.Vessel?.name || '',
    vesselPath: filterObj?.Vessel?.path || '',
    documentType: filterObj?.DocumentFolderType?.name || '',
    documentTypePath: filterObj?.DocumentFolderType?.path || '',
  };
}

/* ---------------------- component ---------------------- */
export default function ChatWindow() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [chatSessions, setChatSessions] = useState([]);
  const [temporarySession, setTemporarySession] = useState(null);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [chatStarted, setChatStarted] = useState(false);
  const [sessionLiveMessages, setSessionLiveMessages] = useState({});
  // NEW — store filters per session
  const [sessionFilters, setSessionFilters] = useState({});

  const [activeFilters, setActiveFilters] = useState(EMPTY_FILTERS);
  const [sessionLoading, setSessionLoading] = useState(false);
  const toggleSidebar = useCallback(() => setSidebarOpen((p) => !p), []);

  /* -----------------------------------------------------------------------------------------
       PATCH 1: FULL FILTER RESET on "New Chat" with localStorage cleanup
  -------------------------------------------------------------------------------------------- */
  const startNewChat = useCallback(() => {
    setCurrentSessionId(null);
    setChatStarted(false);
    setTemporarySession(null);

    setActiveFilters(EMPTY_FILTERS);
    localStorage.removeItem('activeFilters');

    setSessionLiveMessages((p) => {
      const n = { ...p };
      delete n[TEMP_SESSION_ID];
      return n;
    });

    localStorage.removeItem('currentSessionId');
  }, []);

  /* ---------------- persist and restore session id ---------------- */
  useEffect(() => {
    if (currentSessionId) {
      localStorage.setItem('currentSessionId', currentSessionId);
    } else {
      // PATCH: ensure we do not keep stale TEMP or old ids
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

      const existingSessionId =
        currentSessionId || localStorage.getItem('currentSessionId');

      // PATCH: never reuse TEMP as a normal chat session
      const isTempExisting =
        existingSessionId === TEMP_SESSION_ID ||
        currentSessionId === TEMP_SESSION_ID;

      if (isTempExisting) {
        localStorage.removeItem('currentSessionId');
      }

      if (
        existingSessionId &&
        existingSessionId !== TEMP_SESSION_ID &&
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
      setSessionLiveMessages((p) => ({ ...p, [id]: [userMsgObj] }));
      setCurrentSessionId(id);
      localStorage.setItem('currentSessionId', id);
      return id;
    },
    [currentSessionId, sessionLiveMessages]
  );

  const addMessageToSession = useCallback(
    (sessionId, userMsgObj, botMsgObj, options = {}) => {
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

        setSessionLiveMessages((prev) => ({
          ...prev,
          [String(sessionId)]: mapped.map((m) => ({
            ...m,
            loadedFromHistory: true,
          })),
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
    (sessionId, backendMessages) => {
      try {
        const filterObj = extractFilter(backendMessages);

        if (filterObj) {
          const mapped = mapFilter(filterObj);

          setSessionFilters((prev) => ({
            ...prev,
            [sessionId]: mapped,
          }));

          setActiveFilters((prev) => {
            const next = mapped;
            return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
          });
        }
      } catch (error) {
        console.warn('FILTER hydration skipped:', error);
      }

      if (Array.isArray(backendMessages) && backendMessages.length > 0) {
        return setCurrentSessionIdWithMessages(sessionId, backendMessages);
      }

      return setCurrentSessionIdWithMessages(sessionId, []);
    },
    [setCurrentSessionIdWithMessages]
  );

  const handleTemporaryChatToggle = useCallback(
    (nextIsTemp) => {
      // Always wipe global active filters whenever temp mode changes
      setActiveFilters(EMPTY_FILTERS);
      localStorage.removeItem('activeFilters');

      // On EXIT from temporary mode, also forget filters for this session
      if (!nextIsTemp && currentSessionId) {
        setSessionFilters((prev) => {
          const clone = { ...prev };
          delete clone[currentSessionId];
          return clone;
        });
      }
    },
    [currentSessionId]
  );

  return (
    <div className="chat-window">
      <HistorySidebar
        chatSessions={chatSessions}
        className="historySidebar_Container"
        currentSessionId={currentSessionId}
        deleteSession={deleteSession}
        isOpen={sidebarOpen}
        setActiveFilters={(filters) => {
          const isReset =
            !filters.businessUnit &&
            !filters.fleet &&
            !filters.vessel &&
            !filters.documentType;

          // Allow real reset (TEMP exit)
          if (isReset) {
            setActiveFilters(filters);
            return null;
          }

          // Detect if UI filters are in freshly-reset (EMPTY) state
          const uiJustReset =
            !activeFilters.businessUnit &&
            !activeFilters.fleet &&
            !activeFilters.vessel &&
            !activeFilters.documentType;

          // BLOCK sidebar attempting to rehydrate old filters
          if (uiJustReset && !isReset) {
            return null;
          }

          // Normal allowed hydration
          setActiveFilters(filters);
          return null;
        }}
        setChatSessions={setChatSessions}
        setCurrentSessionId={loadBackendSession}
        setSessionLoading={setSessionLoading}
        startNewChat={startNewChat}
        toggleSidebar={toggleSidebar}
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
        handleTemporaryChatToggle={handleTemporaryChatToggle}
        isSessionLoading={sessionLoading}
        liveMessages={liveMessages}
        setActiveFilters={(filters) => {
          localStorage.removeItem('activeFilters'); // force clear
          setActiveFilters(filters);
        }}
        setChatStarted={setChatStarted}
        setCurrentSessionId={setCurrentSessionId}
        onTypingComplete={(id) => stopTypingOnMessage(currentSessionId, id)}
      />
    </div>
  );
}
