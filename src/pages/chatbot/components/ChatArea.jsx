import axios from 'axios';
import { DirectLine } from 'botframework-directlinejs';
import PropTypes from 'prop-types';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { v4 as uuid } from 'uuid';

import ChatBox from './ChatBox.jsx';
import FilterSection from './FilterSection.jsx';
import InputBox from './InputBox.jsx';
import WelcomeScreen from './WelcomeScreen.jsx';
import './ChatArea.css';

/*   NEW: Temporary Chat API */
const TEMP_DOC_API =
  (process.env.REACT_APP_BOT_APP_API_BASE_URL &&
    `${process.env.REACT_APP_BOT_APP_API_BASE_URL}/api/tempDoc`) ||
  (process.env.REACT_APP_NGROK_BOT_BASE_URL &&
    `${process.env.REACT_APP_NGROK_BOT_BASE_URL}/api/tempDoc`);

const BOT_TOKEN_API =
  (process.env.REACT_APP_BOT_APP_API_BASE_URL &&
    `${process.env.REACT_APP_BOT_APP_API_BASE_URL}/api/getDirectLineToken`) ||
  (process.env.REACT_APP_NGROK_BOT_BASE_URL &&
    `${process.env.REACT_APP_NGROK_BOT_BASE_URL}/api/getDirectLineToken`);

const DELETE_TEMP_DOC_API =
  (process.env.REACT_APP_BOT_APP_API_BASE_URL &&
    `${process.env.REACT_APP_BOT_APP_API_BASE_URL}/api/deleteTempDoc`) ||
  (process.env.REACT_APP_NGROK_BOT_BASE_URL &&
    `${process.env.REACT_APP_NGROK_BOT_BASE_URL}/api/deleteTempDoc`);

const createDirectLine = async (
  onActivity,
  userId,
  setToken,
  retryCount = 0
) => {
  try {
    const userData = JSON.parse(localStorage.getItem('user') || '{}');
    const backendToken = userData?.backendToken || '';

    const res = await axios.post(
      BOT_TOKEN_API,
      {},
      {
        headers: {
          Authorization: `Bearer ${backendToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const token = res?.data?.token;
    if (!token) {
      throw new Error('Token not received from backend');
    }

    setToken(token);

    const directLine = new DirectLine({
      token,
      webSocket: true,
    });

    directLine.userId = userId;

    const subscription = directLine.activity$.subscribe({
      next: onActivity,
      error: () => {},
    });

    return { directLine, subscription };
  } catch {
    if (retryCount < 3) {
      await new Promise((res) => {
        setTimeout(res, 2000);
      });
      return createDirectLine(onActivity, userId, setToken, retryCount + 1);
    }

    throw new Error('DirectLine initialization failed');
  }
};

/* ---------------------------------------------
   BOT HELPERS — SonarJS Safe Low Complexity
---------------------------------------------- */

/* =====================================================================
   BOT HELPERS (SonarJS Safe, ESLint Clean, Unicorn Compliant)
   ===================================================================== */

/* ---------------- EXTRACTORS ---------------- */

export function hb_extractImages(raw) {
  if (Array.isArray(raw)) {
    return raw;
  }

  if (typeof raw === 'string' && raw.trim()) {
    return [raw.trim()];
  }

  return [];
}

export function hb_extractCitations(raw) {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw.filter((c) => {
    if (!c) {
      return false;
    }

    return (
      c.web_url ||
      c.url ||
      c.file_name ||
      c.title ||
      (Array.isArray(c.page_number) && c.page_number.length > 0)
    );
  });
}

export function hb_extractFaqs(raw) {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw.filter((f) => {
    return typeof f === 'string' && f.trim() !== '';
  });
}

export function hb_hasPayload(botText, imgs, citations, faqs) {
  const hasText = Boolean(botText && botText.trim());
  const hasImgs = imgs.length > 0;
  const hasCitations = citations.length > 0;
  const hasFaqs = faqs.length > 0;

  return hasText || hasImgs || hasCitations || hasFaqs;
}

/* ---------------- WATERMARK STATE ---------------- */

export function hb_watermarkState(sessionId, activity, mapRef) {
  const cd = activity.channelData || {};
  const botActivityId = activity.id || `${Date.now()}`;
  const correlationId = cd.message_id || botActivityId;

  const existingMsgKey = `${sessionId}::${botActivityId}`;
  const correlationKey = `${sessionId}::${correlationId}`;

  let lastEntry = mapRef[existingMsgKey];
  let isUpdate = Boolean(lastEntry);

  const corrEntry = mapRef[correlationKey];
  if (!lastEntry && corrEntry) {
    lastEntry = corrEntry;
    isUpdate = true;
  }

  const activeKey = lastEntry ? correlationKey : existingMsgKey;
  const isFirstChunk = !isUpdate;

  return {
    botActivityId,
    correlationId,
    existingMsgKey,
    correlationKey,
    lastEntry,
    isUpdate,
    isFirstChunk,
    activeKey,
  };
}

/* =====================================================================
   NEW BUBBLE HANDLER (Simple Case)
   ===================================================================== */

export function hb_handleNewBubble({
  botActivityId,
  correlationId,
  existingMsgKey,
  correlationKey,
  botText,
  imgs,
  citations,
  faqs,
  activity,
  messageWatermarks,
  addMessageToSession,
  sessionId,
}) {
  const snapshot = { text: botText, imgs };

  messageWatermarks[existingMsgKey] = snapshot;
  messageWatermarks[correlationKey] = snapshot;

  addMessageToSession(sessionId, null, {
    type: 'bot',
    id: botActivityId,
    activityId: botActivityId,
    channelMessageId: botActivityId,
    correlationId,
    text: botText,
    images: imgs,
    sources: citations,
    followups: faqs,
    from: activity.from,
    channelId: activity.channelId,
    time: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    }),
    loading: false,
    animateTyping: false,
  });
}

/* =====================================================================
   UPDATE BUBBLE (Split into Two for Low Complexity)
   ===================================================================== */

export function hb_prepareUpdatePayload({
  botActivityId,
  correlationId,
  existingMsgKey,
  correlationKey,
  lastEntry,
  isFirstChunk,
  botText,
  imgs,
  citations,
  faqs,
  activity,
  messageWatermarks,
  addMessageToSession,
  sessionId,
}) {
  const prev = messageWatermarks[correlationKey] || lastEntry || {};

  let nextText = botText;

  if (botText && prev.text && botText.startsWith(prev.text)) {
    nextText = botText.slice(prev.text.length);
  }

  if (!isFirstChunk && nextText) {
    nextText = '';
  }

  const prevImgs = Array.isArray(prev.imgs) ? prev.imgs : [];
  const newImgs = imgs.filter((i) => !prevImgs.includes(i));

  const sameText = prev.text && botText && botText.trim() === prev.text.trim();

  if (sameText) {
    nextText = '';
    botText = '';
    citations = [];
    faqs = [];
  }

  const updatedSnapshot = {
    text: botText || prev.text,
    imgs: [...new Set([...prevImgs, ...imgs])],
  };

  const onlyImagesChanged =
    newImgs.length > 0 &&
    (!botText || botText.trim() === '' || sameText) &&
    citations.length === 0 &&
    faqs.length === 0;

  if (onlyImagesChanged) {
    nextText = '';
    botText = '';
    citations = [];
    faqs = [];
  }

  return {
    botActivityId,
    correlationId,
    existingMsgKey,
    correlationKey,
    updatedSnapshot,
    nextText,
    botText,
    newImgs,
    citations,
    faqs,
    activity,
    messageWatermarks,
    addMessageToSession,
    sessionId,
  };
}

export function hb_commitUpdateBubble({
  botActivityId,
  correlationId,
  existingMsgKey,
  correlationKey,
  updatedSnapshot,
  nextText,
  newImgs,
  citations,
  faqs,
  activity,
  messageWatermarks,
  addMessageToSession,
  sessionId,
}) {
  messageWatermarks[existingMsgKey] = updatedSnapshot;
  messageWatermarks[correlationKey] = updatedSnapshot;

  addMessageToSession(
    sessionId,
    null,
    {
      type: 'bot',
      id: botActivityId,
      activityId: botActivityId,
      channelMessageId: botActivityId,
      correlationId,
      text: nextText,
      images: newImgs.length > 0 ? newImgs : [],
      sources: newImgs.length > 0 ? [] : citations,
      followups: newImgs.length > 0 ? [] : faqs,
      from: activity.from,
      channelId: activity.channelId,
      loading: false,
      animateTyping: false,
    },
    { mergeOnText: true }
  );
}

export function hb_handleUpdateBubble(payload) {
  const cleaned = hb_prepareUpdatePayload(payload);
  hb_commitUpdateBubble(cleaned);
}

/* =====================================================================
   PROCESS BOT ACTIVITY (Called by handleBotActivity)
   ===================================================================== */

export function hb_process(activity, ctx) {
  const { sessionId, userId, watermarks, addMessage } = ctx;

  if (activity.type !== 'message') {
    return;
  }

  if (activity.from?.id === userId) {
    return;
  }

  if (!sessionId) {
    return;
  }

  const cd = activity.channelData || {};

  let botText = String(cd.bot_response || activity.text || '').trim();
  const imgs = hb_extractImages(cd.image_urls);
  let citations = hb_extractCitations(cd.citations);
  let faqs = hb_extractFaqs(cd.faqs);

  if (!hb_hasPayload(botText, imgs, citations, faqs)) {
    return;
  }

  const state = hb_watermarkState(sessionId, activity, watermarks);

  if (!state.isFirstChunk) {
    if (botText) {
      botText = '';
    }
    if (citations.length > 0) {
      citations = [];
    }
    if (faqs.length > 0) {
      faqs = [];
    }
  }

  const payload = {
    ...state,
    botText,
    imgs,
    citations,
    faqs,
    activity,
    messageWatermarks: watermarks,
    addMessageToSession: addMessage,
    sessionId,
  };

  if (state.isUpdate) {
    hb_handleUpdateBubble(payload);
  } else {
    hb_handleNewBubble(payload);
  }
}

/* =====================================================================
   FINAL LOW-COMPLEXITY handleBotActivity
   ===================================================================== */

export const createHandleBotActivity = (
  directLineRef,
  sessionRef,
  messageWatermarks,
  addMessageToSession,
  setIsBotTyping
) => {
  return (activity) => {
    hb_process(activity, {
      sessionId: sessionRef.current,
      userId: directLineRef.current?.userId,
      watermarks: messageWatermarks.current,
      addMessage: addMessageToSession,
    });

    setIsBotTyping(false);
  };
};

export default function ChatArea({
  currentSessionId,
  setCurrentSessionId,
  createSessionFromMessage,
  addMessageToSession,
  handleTemporaryChatToggle = () => {},
  activeFilters = {},
  setActiveFilters,
  liveMessages = [],
  setChatStarted,
  onTypingComplete,
}) {
  const [isTemporary, setIsTemporary] = useState(false);
  const [isBotTyping, setIsBotTyping] = useState(false);
  // eslint-disable-next-line no-unused-vars
  const [directLineToken, setDirectLineToken] = useState(null);

  const [resetInputKey, setResetInputKey] = useState(0);

  const directLineRef = useRef(null);
  const subscriptionRef = useRef(null);
  const sessionRef = useRef(null);
  const dlSessionId = useRef(uuid()).current;

  const messageWatermarks = useRef({});
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const user_email = user?.email || user?.username || '';

  const tempSessionIdRef = useRef(null);
  const tempChatHistoryRef = useRef([]);

  const deleteTempDoc = async () => {
    try {
      const userData = JSON.parse(localStorage.getItem('user') || '{}');

      const payload = {
        user_email,
        sessionId: tempSessionIdRef.current,
      };

      await axios.post(DELETE_TEMP_DOC_API, payload, {
        headers: {
          Authorization: `Bearer ${userData.backendToken}`,
          'Content-Type': 'application/json',
        },
      });
    } catch {
      /* ignore */
    }
  };

  /* eslint-disable-next-line sonarjs/cognitive-complexity */
  const handleBotActivity = useCallback(
    createHandleBotActivity(
      directLineRef,
      sessionRef,
      messageWatermarks,
      addMessageToSession,
      setIsBotTyping
    ),
    [addMessageToSession]
  );

  /* ---------------- Initialize DirectLine ---------------- */
  useEffect(() => {
    let active = true;
    const initConnection = async () => {
      try {
        const { directLine, subscription } = await createDirectLine(
          handleBotActivity,
          dlSessionId,
          setDirectLineToken
        );
        if (active) {
          directLineRef.current = directLine;
          subscriptionRef.current = subscription;
        }
      } catch {
        /* ignore */
      }
    };
    initConnection();

    return () => {
      active = false;
      if (subscriptionRef.current?.unsubscribe) {
        subscriptionRef.current.unsubscribe();
      }
      directLineRef.current = null;
    };
  }, [handleBotActivity, dlSessionId]);

  useEffect(() => {
    if (directLineRef.current) {
      sessionRef.current = currentSessionId;
    }
  }, [currentSessionId]);

  /* ---------------- TEMP DOC API CALL ---------------- */
  const sendTempDocRequest = async (safeText, input, sessionId) => {
    try {
      const userData = JSON.parse(localStorage.getItem('user') || '{}');
      const history = [
        ...tempChatHistoryRef.current,
        { user_type: 'User', message: safeText },
      ];

      let file_base64 = null;
      let filetype = null;

      if (input?.file) {
        const { base64, name } = input.file;
        file_base64 = base64;
        filetype = name.split('.').pop().toLowerCase();
      }

      const payload = {
        user_query: safeText,
        chat_history: history,
        file_base64,
        user_email,
        filetype,
        session_id: tempSessionIdRef.current,
      };

      const res = await axios.post(TEMP_DOC_API, payload, {
        headers: {
          Authorization: `Bearer ${userData.backendToken}`,
          'Content-Type': 'application/json',
        },
      });

      const botText = res?.data?.answer || 'No response received.';

      addMessageToSession(sessionId, null, {
        type: 'bot',
        id: `temp_${Date.now()}`,
        text: botText,
        images: [],
        sources: [],
        followups: [],
        time: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        loading: false,
        animateTyping: false,
      });

      tempChatHistoryRef.current = [
        ...history,
        { user_type: 'BOT', message: botText },
      ].slice(-5);
    } catch (error) {
      let fallbackText = 'Bot is unable to process your request.';
      let raw;

      try {
        raw = error?.response?.data;
      } catch {
        raw = null;
      }

      if (typeof raw === 'string') {
        fallbackText = raw;
      } else if (raw?.answer) {
        fallbackText = raw.answer;
      }

      addMessageToSession('TEMP', null, {
        type: 'bot',
        id: `temp_error_${Date.now()}`,
        text: fallbackText,
        images: [],
        sources: [],
        followups: [],
        time: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        loading: false,
        animateTyping: false,
      });

      tempChatHistoryRef.current = [
        ...tempChatHistoryRef.current,
        { user_type: 'BOT', message: fallbackText },
      ].slice(-5);
    }
  };

  /* ---------------- Handle User Message ---------------- */
  /* eslint-disable-next-line sonarjs/cognitive-complexity */
  const handleUserMessage = async (input) => {
    const safeText = (typeof input === 'string' && input) || input?.text || '';
    if (!safeText.trim() && !input?.file) {
      return;
    }

    if (!isTemporary && !activeFilters?.businessUnit) {
      alert('Please select Business Unit before sending a query.');
      return;
    }

    if (isTemporary) {
      const sessionId = 'TEMP';
      const userMsg = {
        type: 'user',
        text: safeText,
        file: input?.file
          ? {
              base64: input.file.base64,
              name: input.file.name,
              mimeType: input.file.type,
              size: input.file.size > 0 ? input.file.size : null,
            }
          : null,
        time: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      createSessionFromMessage(safeText, userMsg, null, true);
      setChatStarted(true);
      setIsBotTyping(true);
      await sendTempDocRequest(safeText, input, sessionId);
      setIsBotTyping(false);
      return;
    }

    // Normal chat
    const userMsg = {
      type: 'user',
      text: safeText,
      file: input?.file
        ? {
            base64: input.file.base64,
            name: input.file.name,
            mimeType: input.file.type,
            size: input.file.size > 0 ? input.file.size : null,
          }
        : null,
      time: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    let sessionId = currentSessionId;
    if (currentSessionId) {
      addMessageToSession(currentSessionId, userMsg, null);
    } else {
      sessionId = createSessionFromMessage(safeText, userMsg, null, false);
    }

    const tempBotId = `bot_${Date.now()}_${uuid()}`;
    setChatStarted(true);
    setIsBotTyping(true);

    try {
      const payload = {
        user_query: safeText,
        user_email,
        session_id: sessionId,
        filters: { ...activeFilters },
      };

      if (input?.file && input.file.base64) {
        payload.file = {
          base64: input.file.base64,
          name: input.file.name,
          mimeType: input.file.type,
          size: input.file.size > 0 ? input.file.size : null,
        };
      }

      directLineRef.current
        .postActivity({
          from: { id: dlSessionId, name: 'user' },
          type: 'message',
          text: safeText || '(file upload)',
          channelData: { value: payload, message_id: tempBotId },
        })
        .subscribe({
          next: () => {},
          error: () => {},
        });
    } catch {
      /* ignore */
    }
  };

  /* ---------------- Render ---------------- */
  return (
    <div className="chat-area">
      <FilterSection
        activeFilters={activeFilters}
        filters={activeFilters}
        isTemporary={isTemporary}
        onFiltersChange={(payload) => {
          setActiveFilters(payload);
          localStorage.setItem('activeFilters', JSON.stringify(payload));
        }}
        onTemporaryToggle={async (checked) => {
          setIsTemporary(checked);
          handleTemporaryChatToggle?.(checked);

          setResetInputKey((prev) => prev + 1);
          setCurrentSessionId(checked ? 'TEMP' : null);

          if (checked) {
            tempSessionIdRef.current = uuid();
            tempChatHistoryRef.current = [];
          }

          if (!checked && setActiveFilters) {
            await deleteTempDoc();

            tempChatHistoryRef.current = [];
            tempSessionIdRef.current = null;

            addMessageToSession('TEMP', null, null, {
              resetSession: true,
            });

            for (const key of Object.keys(messageWatermarks.current)) {
              if (key.startsWith('TEMP::')) {
                delete messageWatermarks.current[key];
              }
            }

            setActiveFilters({
              businessUnit: '',
              fleet: '',
              vessel: '',
              documentType: '',
            });

            localStorage.removeItem('activeFilters');

            setCurrentSessionId(null);
            setChatStarted(false);
          }
        }}
      />

      {isTemporary ? (
        <>
          {!liveMessages || liveMessages.length === 0 ? (
            <>
              <WelcomeScreen isTemporary />
              <InputBox
                onSend={handleUserMessage}
                resetInputTrigger={resetInputKey}
                allowFileOnly
                allowedFileTypes={['pdf', 'doc', 'docx', 'txt', 'xls', 'xlsx']}
              />
            </>
          ) : (
            <>
              <ChatBox
                currentSessionId="TEMP"
                liveMessages={Array.isArray(liveMessages) ? liveMessages : []}
                isBotTyping={isBotTyping}
                onTypingComplete={onTypingComplete}
                isTemporarySession
              />
              <InputBox
                onSend={handleUserMessage}
                resetInputTrigger={resetInputKey}
                allowFileOnly
              />
            </>
          )}
        </>
      ) : (
        <>
          {currentSessionId ? (
            <>
              <ChatBox
                currentSessionId={currentSessionId}
                liveMessages={Array.isArray(liveMessages) ? liveMessages : []}
                isBotTyping={isBotTyping}
                onTypingComplete={onTypingComplete}
                isTemporarySession={false}
              />
              <InputBox
                onSend={handleUserMessage}
                resetInputTrigger={resetInputKey}
                allowFileOnly={false}
                allowedFileTypes={['png', 'jpg', 'jpeg']}
              />
            </>
          ) : (
            <>
              <WelcomeScreen />
              <InputBox
                onSend={handleUserMessage}
                resetInputTrigger={resetInputKey}
                allowFileOnly={false}
                allowedFileTypes={['png', 'jpg', 'jpeg']}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}

ChatArea.propTypes = {
  currentSessionId: PropTypes.string,
  setCurrentSessionId: PropTypes.func.isRequired,
  createSessionFromMessage: PropTypes.func.isRequired,
  addMessageToSession: PropTypes.func.isRequired,
  handleTemporaryChatToggle: PropTypes.any,
  activeFilters: PropTypes.object,
  setActiveFilters: PropTypes.func,
  liveMessages: PropTypes.array,
  setChatStarted: PropTypes.func.isRequired,
  onTypingComplete: PropTypes.func,
};
