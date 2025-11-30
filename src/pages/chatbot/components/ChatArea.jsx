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
import {
  logUIEvent,
  logUIError,
  generateCorrelationId,
} from '../../../../src/telemetry/index.js';
import Toast from '../../../components/toast/Toast.jsx';

/*   EXPORT FILTER GUARD HERE */
export const filterGuard = { skip: false };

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

const DL_TOKEN_PATH = '/api/getDirectLineToken';
const CORRELATION_HEADER = 'x-correlation-id';

const createDirectLine = async (
  onActivity,
  userId,
  setToken,
  retryCount = 0
) => {
  let correlationId = generateCorrelationId();
  const userData = JSON.parse(localStorage.getItem('user') || '{}');
  const email = userData?.username || userData?.email;
  const backendToken = userData?.backendToken || '';

  try {
    logUIEvent(
      `${correlationId} | ${email} | frontend | directline token fetch | ${DL_TOKEN_PATH}`
    );

    const res = await axios.post(
      BOT_TOKEN_API,
      {},
      {
        headers: {
          Authorization: `Bearer ${backendToken}`,
          'Content-Type': 'application/json',
          [CORRELATION_HEADER]: correlationId,
        },
      }
    );

    correlationId = res.headers[CORRELATION_HEADER] || correlationId;

    const token = res?.data?.token;
    if (!token) {
      throw new Error('Token not received from backend');
    }

    logUIEvent(
      `${correlationId} | ${email} | frontend | directline token fetch success | ${DL_TOKEN_PATH}`
    );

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
  } catch (error) {
    logUIError(
      `${correlationId} | ${email} | frontend | directline token fetch error | ${DL_TOKEN_PATH} | Error: ${error.message}`
    );

    if (retryCount < 3) {
      await new Promise((res) => setTimeout(res, 2000));
      return createDirectLine(onActivity, userId, setToken, retryCount + 1);
    }

    throw new Error('DirectLine initialization failed');
  }
};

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
    correlationId: dlId,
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

function hp_getNextText(botText, prevText, isFirstChunk) {
  if (!botText) {
    return '';
  }

  if (prevText && botText.startsWith(prevText)) {
    const sliced = botText.slice(prevText.length);
    return isFirstChunk ? sliced : '';
  }

  return isFirstChunk ? botText : '';
}

function hp_isSameText(prevText, botText) {
  if (!prevText || !botText) {
    return false;
  }
  return prevText.trim() === botText.trim();
}

function hp_isOnlyImagesChanged({
  newImgs,
  sameText,
  botText,
  citations,
  faqs,
  prev,
}) {
  if (newImgs.length === 0) {
    return false;
  }

  const noBotText = !botText || botText.trim() === '';

  const citationsMatch =
    citations.length === 0 ||
    JSON.stringify(citations) === JSON.stringify(prev.citations);

  const faqsMatch =
    faqs.length === 0 || JSON.stringify(faqs) === JSON.stringify(prev.faqs);

  return (sameText || noBotText) && citationsMatch && faqsMatch;
}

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
  const prevText = prev.text || '';

  const nextText = hp_getNextText(botText, prevText, isFirstChunk);

  const prevImgs = Array.isArray(prev.imgs) ? prev.imgs : [];
  const newImgs = imgs.filter((i) => !prevImgs.includes(i));

  const sameText = hp_isSameText(prevText, botText);

  if (sameText) {
    botText = '';
    citations = [];
    faqs = [];
  }

  const onlyImagesChanged = hp_isOnlyImagesChanged({
    newImgs,
    sameText,
    botText,
    citations,
    faqs,
    prev,
  });

  if (onlyImagesChanged) {
    botText = '';
    citations = [];
    faqs = [];
  }

  const updatedSnapshot = {
    text: botText || prevText,
    imgs: [...new Set([...prevImgs, ...imgs])],
  };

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

  // If only images came in → merge into existing bubble (no new bubble)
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
        sources: citations,
        followups: faqs,
        from: activity.from,
        channelId: activity.channelId,
        loading: false,
        animateTyping: false,
      },
      { mergeOnImages: true } //   keep same messageId, merge images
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
  mappedFilters,
  user
) => {
  let finalBusinessUnitId = mappedFilters.businessUnitId;

  const match = user?.userBusinessUnits?.find(
    (u) =>
      u.id === finalBusinessUnitId ||
      u.sharepointID === finalBusinessUnitId ||
      u.sharepointConfig?.id === finalBusinessUnitId
  );

  const resolvedSiteId =
    match?.siteId ||
    match?.sharepointConfig?.siteId ||
    match?.sharepointConfig?.id ||
    null;

  if (resolvedSiteId) {
    finalBusinessUnitId = resolvedSiteId;
  }

  const payload = {
    user_query: safeText,
    user_email,
    session_id: sessionId,
    filters: {
      ...mappedFilters,
      businessUnitId: finalBusinessUnitId,
    },
  };

  if (input?.file && (input.file.size ?? 0) > 0) {
    payload.file = {
      base64: input.file.base64,
      name: input.file.name,
      mimeType: input.file.type,
      size: input.file.size,
    };
  }

  return payload;
};

/* =====================================================================
   NEW: Safe filter equality guard (prevents oscillation)
   ===================================================================== */

const areFiltersEqual = (a, b) => {
  if (!a && !b) {
    return true;
  }
  if (!a || !b) {
    return false;
  }

  const keys = [
    'businessUnit',
    'businessUnitId',
    'fleet',
    'fleetPath',
    'vessel',
    'vesselPath',
    'documentType',
    'documentTypePath',
  ];

  for (const key of keys) {
    const av = a[key] || '';
    const bv = b[key] || '';
    if (av !== bv) {
      return false;
    }
  }

  return true;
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
  disableInput,
  isPreviewMode,
}) {
  const [isTemporary, setIsTemporary] = useState(false);
  const [isBotStreaming, setIsBotStreaming] = useState(false);
  const [isBotLocked, setIsBotLocked] = useState(false);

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
  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'warning',
  });

  const deleteTempDoc = async () => {
    let correlationId = generateCorrelationId();
    const userData = JSON.parse(localStorage.getItem('user') || '{}');
    const email = userData?.username || userData?.email;

    try {
      logUIEvent(
        `${correlationId} | ${email} | frontend | delete temp doc | /api/deleteTempDoc`
      );

      const payload = {
        user_email,
        sessionId: tempSessionIdRef.current,
      };

      const res = await axios.post(DELETE_TEMP_DOC_API, payload, {
        headers: {
          Authorization: `Bearer ${userData.backendToken}`,
          'Content-Type': 'application/json',
          [CORRELATION_HEADER]: correlationId,
        },
      });

      correlationId = res.headers[CORRELATION_HEADER] || correlationId;

      logUIEvent(
        `${correlationId} | ${email} | frontend | delete temp doc success | /api/deleteTempDoc`
      );
    } catch (error) {
      logUIError(
        `${correlationId} | ${email} | frontend | delete temp doc error | /api/deleteTempDoc | Error: ${error.message}`
      );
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
        setIsBotStreaming(true);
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
    setIsBotStreaming(false);
  }, [currentSessionId]);

  useEffect(() => {
    if (!liveMessages || liveMessages.length === 0) {
      setIsBotStreaming(false);
    }
  }, [liveMessages]);

  /* ---------------- TEMP DOC API CALL ---------------- */
  const sendTempDocRequest = async (safeText, input, sessionId) => {
    let correlationId = generateCorrelationId();
    const userData = JSON.parse(localStorage.getItem('user') || '{}');
    const email = userData?.username || userData?.email;

    try {
      logUIEvent(
        `${correlationId} | ${email} | frontend | temp doc upload | /api/tempDoc`
      );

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
          [CORRELATION_HEADER]: correlationId,
        },
      });

      correlationId = res.headers[CORRELATION_HEADER] || correlationId;

      logUIEvent(
        `${correlationId} | ${email} | frontend | temp doc upload success | /api/tempDoc`
      );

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
      logUIError(
        `${correlationId} | ${email} | frontend | temp doc upload error | /api/tempDoc | Error: ${error.message}`
      );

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
    setIsBotStreaming(true);
    setIsBotLocked(true);
    await sendTempDocRequest(safeText, input, sessionId);
  };

  /**
   * Resolves the correct SiteId from BusinessUnitId, including nested SharePoint & children.
   * No UI impact — only used for outgoing payload.
   */
  const resolveBusinessUnitSiteId = (businessUnitId, units = []) => {
    for (const unit of units) {
      // direct match
      if (unit.id === businessUnitId || unit.sharepointID === businessUnitId) {
        return unit.siteId || businessUnitId;
      }

      // sharepointConfig match
      if (unit.sharepointConfig?.id === businessUnitId) {
        return unit.sharepointConfig?.siteId || businessUnitId;
      }

      // nested children recursion
      if (Array.isArray(unit.children)) {
        const nested = resolveBusinessUnitSiteId(businessUnitId, unit.children);
        if (nested && nested !== businessUnitId) {
          return nested;
        }
      }
    }

    return businessUnitId; // default: no mapping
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
    setIsBotStreaming(true);
    setIsBotLocked(true);

    try {
      // FIXED: Always resolve to SiteId BEFORE sending
      const mappedFilters = { ...activeFilters };

      if (mappedFilters.businessUnitId && user?.userBusinessUnits) {
        mappedFilters.businessUnitId = resolveBusinessUnitSiteId(
          mappedFilters.businessUnitId,
          user.userBusinessUnits
        );
      }

      // 🔥 Update UI AFTER payload is prepared (not before)
      const payload = buildPayload(
        safeText,
        input,
        sessionId,
        user_email,
        mappedFilters,
        user
      );

      // create correlationId ONCE so we can send it in the payload
      const correlationId2 = generateCorrelationId();

      // TELEMETRY: Log full payload snapshot
      try {
        const payloadString = JSON.stringify(payload);
        logUIEvent(
          `${correlationId2} | ${user_email} | frontend | payload snapshot | inputbox | ${payloadString}`
        );
      } catch (error) {
        logUIError(
          `${correlationId2} | ${user_email} | frontend | payload stringify error | inputbox | ${error.message}`
        );
      }

      // Update filter state only if changed (to keep UI synced)
      if (!areFiltersEqual(activeFilters, mappedFilters)) {
        setActiveFilters(mappedFilters);
      }
      directLineRef.current
        .postActivity({
          from: { id: dlSessionId, name: 'user' },
          type: 'message',
          text: safeText || '(file upload)',
          channelData: {
            value: {
              ...payload,
              coRelationID: correlationId2,
            },
            filters: payload.filters,
            message_id: tempBotId,
          },
        })
        .subscribe({});
    } catch {
      // value
    }
  };

  const handleUserMessage = async (input) => {
    const safeText = (typeof input === 'string' && input) || input?.text || '';

    if (!safeText.trim() && !input?.file) {
      return;
    }

    if (!isTemporary && !activeFilters?.businessUnit) {
      setToast({
        show: true,
        message: 'Please select Business Unit before sending a query.',
        type: 'warning',
      });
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
    // setIsBotAnimating(false); // unlock input
    setIsBotStreaming(false); // stop thinking dots
    setIsBotLocked(false);
    if (onTypingComplete) {
      onTypingComplete();
    }
  }, [onTypingComplete]);

  /* ---------------- Render ---------------- */
  return (
    <div className="chat-area">
      <FilterSection
        isPreviewMode={isPreviewMode}
        activeFilters={activeFilters}
        isTemporary={isTemporary}
        onFiltersChange={(next) => {
          const safeNext = next || {};
          const prev = activeFilters || {};

          // 🔹 1) Skip hydration-triggered update
          if (filterGuard.skip) {
            filterGuard.skip = false;
            return;
          }

          // 🔹 2) Skip duplicate update
          if (areFiltersEqual(prev, safeNext)) {
            return;
          }

          // 🔹 3) Apply filter normally
          setActiveFilters(safeNext);
        }}
        onTemporaryToggle={async (checked) => {
          // 1) Update ChatArea temporary state (UI checkbox sync)
          setIsTemporary(checked);

          // 2) Notify ChatWindow (filter + session clean logic)
          handleTemporaryChatToggle(checked);

          // 3) Preserve ALL your original functionality
          setResetInputKey((prev) => prev + 1);

          if (checked) {
            // Enter temporary mode
            setCurrentSessionId('TEMP');
            tempSessionIdRef.current = uuid();
            tempChatHistoryRef.current = [];
            setIsBotStreaming(false);
          } else {
            // Exit temporary mode
            await deleteTempDoc();
            tempChatHistoryRef.current = [];
            tempSessionIdRef.current = null;
            setCurrentSessionId(null);

            addMessageToSession('TEMP', null, null, { resetSession: true });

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
                isBotResponding={isBotLocked}
                isTemporary={true}
                disableInput={disableInput}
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
                isBotResponding={isBotLocked}
                deleteTempDocBeforeUpload={deleteTempDoc}
                isTemporary={true}
                disableInput={disableInput}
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
                isBotResponding={isBotLocked}
                isTemporary={false}
                disableInput={disableInput}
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
                isBotResponding={isBotLocked}
                isTemporary={false}
                disableInput={disableInput}
              />
            </>
          )}
        </>
      )}
      {toast.show && (
        <Toast
          message={toast.message}
          type={toast.type}
          show={toast.show}
          onClose={() => setToast({ ...toast, show: false })}
        />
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
  disableInput: PropTypes.bool,
  isPreviewMode: PropTypes.bool,
};
