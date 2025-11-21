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

  // ALWAYS use real DirectLine activity.id
  const dlId = activity.id;

  addMessageToSession(sessionId, null, {
    type: 'bot',
    id: dlId,
    activityId: dlId,
    channelMessageId: dlId,
    correlationId, // keep for merging, never for UI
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
    animateTyping: true,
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

  const dlId = activity.id; // real DirectLine ID

  const onlyImages = newImgs.length > 0 && !nextText;

  if (onlyImages) {
    addMessageToSession(
      sessionId,
      null,
      {
        type: 'bot',
        id: dlId,
        activityId: dlId,
        channelMessageId: dlId,
        correlationId,
        text: '',
        images: newImgs,
        sources: [],
        followups: [],
        from: activity.from,
        channelId: activity.channelId,
        loading: false,
        animateTyping: true,
        isFollowUpUpdate: true,
      },
      { mergeOnText: true }
    );
    return;
  }

  addMessageToSession(
    sessionId,
    null,
    {
      type: 'bot',
      id: dlId,
      activityId: dlId,
      channelMessageId: dlId,
      correlationId,
      text: nextText,
      images: newImgs,
      sources: citations,
      followups: faqs,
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

  // ---- Skip invalid ----
  if (activity.type !== 'message') {
    return;
  }
  if (activity.from?.id === userId) {
    return;
  }
  if (!sessionId) {
    return;
  }

  // ---- Destructure channelData ----
  const cd = activity.channelData || {};
  const {
    bot_response,
    image_urls,
    citations: rawCitations,
    faqs: rawFaqs,
  } = cd;

  // ---- Extract payload ----
  const rawBotText = bot_response || activity.text || '';
  let botText = String(rawBotText).trim();

  const imgs = hb_extractImages(image_urls);
  let citations = hb_extractCitations(rawCitations);
  let faqs = hb_extractFaqs(rawFaqs);

  // ---- Ignore empty payload ----
  const hasPayloadFlag = hb_hasPayload(botText, imgs, citations, faqs);
  if (!hasPayloadFlag) {
    return;
  }

  // ---- Watermark state ----
  const state = hb_watermarkState(sessionId, activity, watermarks);
  const { isFirstChunk, correlationKey, isUpdate } = state;

  const prevSnapshot = watermarks[correlationKey];

  // =====================================================
  // FIX: Prevent animation restart on follow-up chunk
  //      and ignore repeated text/citations/faqs
  // =====================================================
  if (!isFirstChunk && prevSnapshot?.text) {
    const prevText = String(prevSnapshot.text).trim();
    const sameText = prevText === botText;

    if (sameText) {
      botText = '';
      citations = [];
      faqs = [];
    }
  }

  // ---- Prepare payload for update/new bubble ----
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

  // ---- Update bubble or create new ----
  if (isUpdate) {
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
  addMessageToSession
) => {
  return (activity) => {
    hb_process(activity, {
      sessionId: sessionRef.current,
      userId: directLineRef.current?.userId,
      watermarks: messageWatermarks.current,
      addMessage: addMessageToSession,
    });
  };
};

/* =====================================================================
   USER MESSAGE HELPERS (Top-Level for Unicorn Rule)
   ===================================================================== */

export const buildUserMessage = (safeText, input) => ({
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
});

export const buildPayload = (
  safeText,
  input,
  sessionId,
  user_email,
  activeFilters
) => {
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

  return payload;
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
  const [isBotAnimating, setIsBotAnimating] = useState(false);
  const [isBotStreaming, setIsBotStreaming] = useState(false);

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

  const handleBotActivity = useCallback(
    (activity) => {
      createHandleBotActivity(
        directLineRef,
        sessionRef,
        messageWatermarks,
        addMessageToSession
      )(activity);

      //   BOT FINAL CHUNK DETECTED
      // DirectLine signals "final" message by absence of channelData.bot_response
      // or by having a "replyToId"
      if (
        activity.type === 'message' &&
        activity.from?.id !== directLineRef.current?.userId
      ) {
        setIsBotStreaming(true); // bot is thinking
      }
    },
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

  useEffect(() => {
    // Whenever we switch sessions → unlock input
    setIsBotAnimating(false);
    setIsBotStreaming(false);
  }, [currentSessionId]);

  useEffect(() => {
    if (!liveMessages || liveMessages.length === 0) {
      setIsBotAnimating(false);
      setIsBotStreaming(false);
    }
  }, [liveMessages]);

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
        animateTyping: true,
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

  /* ---------------- Handle User Message (Refactored) ---------------- */

  const handleTemporaryMessage = async (safeText, input) => {
    const sessionId = 'TEMP';
    const userMsg = buildUserMessage(safeText, input);

    createSessionFromMessage(safeText, userMsg, null, true);
    setChatStarted(true);
    setIsBotStreaming(true); // show thinking dots
    setIsBotAnimating(true); // lock InputBox
    await sendTempDocRequest(safeText, input, sessionId);
    // setIsBotTyping(false);
  };

  const handleNormalMessage = (safeText, input) => {
    const userMsg = buildUserMessage(safeText, input);

    let sessionId = currentSessionId;
    if (currentSessionId) {
      addMessageToSession(currentSessionId, userMsg, null);
    } else {
      sessionId = createSessionFromMessage(safeText, userMsg, null, false);
    }

    const tempBotId = `bot_${Date.now()}_${uuid()}`;
    setChatStarted(true);
    setIsBotStreaming(true); // show thinking dots
    setIsBotAnimating(true); // lock InputBox

    try {
      const payload = buildPayload(
        safeText,
        input,
        sessionId,
        user_email,
        activeFilters
      );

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

  const handleUserMessage = async (input) => {
    const safeText = (typeof input === 'string' && input) || input?.text || '';

    if (!safeText.trim() && !input?.file) {
      return;
    }

    if (!isTemporary && !activeFilters?.businessUnit) {
      // eslint-disable-next-line no-alert
      alert('Please select Business Unit before sending a query.');
      return;
    }

    if (isTemporary) {
      await handleTemporaryMessage(safeText, input);
      return;
    }

    handleNormalMessage(safeText, input);
  };

  /* ---------------- Typing done handler (for GPT-style animation) ----- */

  const handleTypingDone = useCallback(() => {
    setIsBotAnimating(false); // unlock input
    setIsBotStreaming(false); // stop thinking dots

    if (onTypingComplete) {
      onTypingComplete();
    }
  }, [onTypingComplete]);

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

          if (checked) {
            setCurrentSessionId('TEMP');
            tempSessionIdRef.current = uuid();
            tempChatHistoryRef.current = [];

            // ★ FIX
            setIsBotAnimating(false);
            setIsBotStreaming(false);
          } else {
            await deleteTempDoc();

            tempChatHistoryRef.current = [];
            tempSessionIdRef.current = null;
            setCurrentSessionId(null);

            addMessageToSession('TEMP', null, null, { resetSession: true });

            // ★ FIX
            setIsBotAnimating(false);
            setIsBotStreaming(false);

            setResetInputKey((prev) => prev + 1);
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
                allowFileOnly
                allowedFileTypes={['pdf', 'doc', 'docx', 'txt', 'xls', 'xlsx']}
                resetInputTrigger={resetInputKey}
                onSend={handleUserMessage}
                isBotResponding={isBotAnimating}
              />
            </>
          ) : (
            <>
              <ChatBox
                isTemporarySession
                currentSessionId="TEMP"
                // isBotTyping={isBotTyping}
                isBotTyping={isBotStreaming}
                liveMessages={Array.isArray(liveMessages) ? liveMessages : []}
                onTypingDone={handleTypingDone}
                // setIsBotTyping={setIsBotTyping}
              />
              <InputBox
                allowFileOnly
                resetInputTrigger={resetInputKey}
                onSend={handleUserMessage}
                isBotResponding={isBotAnimating}
                deleteTempDocBeforeUpload={deleteTempDoc}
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
                // isBotTyping={isBotTyping}
                isBotTyping={isBotStreaming}
                isTemporarySession={false}
                liveMessages={Array.isArray(liveMessages) ? liveMessages : []}
                onTypingDone={handleTypingDone}
              />
              <InputBox
                allowFileOnly={false}
                allowedFileTypes={['png', 'jpg', 'jpeg']}
                resetInputTrigger={resetInputKey}
                onSend={handleUserMessage}
                isBotResponding={isBotAnimating}
              />
            </>
          ) : (
            <>
              <WelcomeScreen />
              <InputBox
                allowFileOnly={false}
                allowedFileTypes={['png', 'jpg', 'jpeg']}
                resetInputTrigger={resetInputKey}
                onSend={handleUserMessage}
                isBotResponding={isBotAnimating}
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
