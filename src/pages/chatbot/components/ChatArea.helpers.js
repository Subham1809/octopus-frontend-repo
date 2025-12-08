// ChatArea.helpers.js
import axios from 'axios';
import { DirectLine } from 'botframework-directlinejs';

import {
  logUIEvent,
  logUIError,
  generateCorrelationId,
} from '../../../../src/telemetry/index.js';
import {
  BOT_TOKEN_API,
  DL_TOKEN_PATH,
  CORRELATION_HEADER,
} from '../chatbot.constants.js';

/* =====================================================================
   DIRECTLINE INITIALIZATION
   ===================================================================== */

export const createDirectLine = async (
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
      await new Promise((res) => {
        setTimeout(res, 2000);
      });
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

  const dlId = activity.id;

  addMessageToSession(sessionId, null, {
    type: 'bot',
    id: dlId,
    activityId: dlId,
    channelMessageId: dlId,
    correlationId: dlId,
    trueActivityId: dlId,
    finalActivityId: dlId,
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
    if (isFirstChunk) {
      return sliced;
    }
    return '';
  }

  if (isFirstChunk) {
    return botText;
  }
  return '';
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
  const newImgs = imgs.filter((i) => {
    return !prevImgs.includes(i);
  });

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

  const dlId = activity.id;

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
        trueActivityId: dlId,
        finalActivityId: dlId,
        text: '',
        images: newImgs,
        sources: citations,
        followups: faqs,
        from: activity.from,
        channelId: activity.channelId,
        loading: false,
        animateTyping: false,
      },
      { mergeOnImages: true }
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
      trueActivityId: dlId,
      finalActivityId: dlId,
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
  const {
    bot_response,
    image_urls,
    citations: rawCitations,
    faqs: rawFaqs,
  } = cd;

  const rawBotText = bot_response || activity.text || '';
  let botText = String(rawBotText).trim();

  const imgs = hb_extractImages(image_urls);
  let citations = hb_extractCitations(rawCitations);
  let faqs = hb_extractFaqs(rawFaqs);

  const hasPayloadFlag = hb_hasPayload(botText, imgs, citations, faqs);
  if (!hasPayloadFlag) {
    return;
  }

  const state = hb_watermarkState(sessionId, activity, watermarks);
  const { isFirstChunk, correlationKey, isUpdate } = state;

  const prevSnapshot = watermarks[correlationKey];

  if (!isFirstChunk && prevSnapshot?.text) {
    const prevText = String(prevSnapshot.text).trim();
    const sameText = prevText === botText;

    if (sameText) {
      botText = '';
      citations = [];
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
   USER MESSAGE HELPERS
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
  userEmail,
  mappedFilters,
  user,
  contextMessages = []
) => {
  let finalBusinessUnitId = mappedFilters.businessUnitId;

  const match = user?.userBusinessUnits?.find((u) => {
    return (
      u.id === finalBusinessUnitId ||
      u.sharepointID === finalBusinessUnitId ||
      u.sharepointConfig?.id === finalBusinessUnitId
    );
  });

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
    user_email: userEmail,
    session_id: sessionId,
    filters: {
      ...mappedFilters,
      businessUnitId: finalBusinessUnitId,
    },
  };
  payload.conversation_history = contextMessages;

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
   FILTER HELPERS
   ===================================================================== */

export const areFiltersEqual = (a, b) => {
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

/**
 * Resolves the correct SiteId from BusinessUnitId, including nested SharePoint & children.
 * No UI impact — only used for outgoing payload.
 */
export const resolveBusinessUnitSiteId = (businessUnitId, units = []) => {
  for (const unit of units) {
    if (unit.id === businessUnitId || unit.sharepointID === businessUnitId) {
      return unit.siteId || businessUnitId;
    }

    if (unit.sharepointConfig?.id === businessUnitId) {
      return unit.sharepointConfig?.siteId || businessUnitId;
    }

    if (Array.isArray(unit.children)) {
      const nested = resolveBusinessUnitSiteId(businessUnitId, unit.children);
      if (nested && nested !== businessUnitId) {
        return nested;
      }
    }
  }

  return businessUnitId;
};

function formatPairs(pairs) {
  return pairs.flatMap((p) => [
    { user_type: 'User', message: p.user },
    { user_type: 'BOT', message: p.bot },
  ]);
}

function collectPairs(messages) {
  const result = [];
  let pendingUser = null;
  let pendingBot = null;
  const maxPairs = 5;

  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];

    if (!msg || !msg.text) {
      continue;
    }

    if (msg.type === 'user' && !pendingUser) {
      pendingUser = msg.text;
    } else if (msg.type === 'bot' && !pendingBot) {
      pendingBot = msg.text;
    }

    const pairCompleted = Boolean(pendingUser && pendingBot);

    if (pairCompleted) {
      result.push({ user: pendingUser, bot: pendingBot });

      if (result.length === maxPairs) {
        break;
      }

      pendingUser = null;
      pendingBot = null;
    }
  }

  return result.reverse();
}

export function extractLast5Pairs(messages = []) {
  const pairs = collectPairs(messages);
  return formatPairs(pairs);
}
