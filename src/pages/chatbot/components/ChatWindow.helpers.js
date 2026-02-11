// ChatWindow.helpers.js
import { UNTITLED_SESSION_TITLE } from '../chatbot.constants.js';

/* ---------------- 1) Detect follow-up chunk ------------------- */
function rnm_isFollowUp(list, botMsgObj) {
  if (!botMsgObj || botMsgObj?.type !== 'bot') {
    return false;
  }

  return list.some(
    (m) =>
      m.type === 'bot' &&
      (m.correlationId === botMsgObj.correlationId ||
        m.activityId === botMsgObj.activityId ||
        m.finalActivityId === botMsgObj.finalActivityId)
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

function rnm_isDuplicateChunk(next, botMsgObj) {
  const noNewText =
    !botMsgObj.text || botMsgObj.text.trim() === (next.text || '').trim();

  const noNewSources = !botMsgObj.sources || botMsgObj.sources.length === 0;

  const noNewFollowups =
    !botMsgObj.followups || botMsgObj.followups.length === 0;

  const noNewImages =
    !botMsgObj.images ||
    botMsgObj.images.length === 0 ||
    JSON.stringify(botMsgObj.images) === JSON.stringify(next.images || []);

  return noNewText && noNewImages && noNewSources && noNewFollowups;
}

function rnm_mergeImages(next, botMsgObj) {
  if (!Array.isArray(botMsgObj.images) || botMsgObj.images.length === 0) {
    return next;
  }

  const combined = [...(next.images || []), ...botMsgObj.images];

  if (JSON.stringify(combined) !== JSON.stringify(next.images)) {
    next.images = combined;
  }

  return next;
}

/* ---------------- 3) Merge with existing bot bubble ----------- */
function rnm_mergeBubble(existing, botMsgObj) {
  //  Keep the same object reference
  const next = existing;

  // ---- PREVENT DUPLICATE MERGES (important) ----
  if (rnm_isDuplicateChunk(next, botMsgObj)) {
    return next;
  }

  /**
   * Always treat the *latest* DirectLine activity.id as the final one
   * (text chunk first, image-only chunk later, etc.)
   *
   * This does NOT affect React keys any more (we'll fix keys in ChatBox),
   * but it *does* give feedback the correct final ID like "...|0000010".
   */
  if (botMsgObj.id) {
    next.finalActivityId = botMsgObj.id;
  } else if (!next.finalActivityId) {
    // fallback for very old data / history
    next.finalActivityId =
      botMsgObj.message_id ||
      botMsgObj.finalActivityId ||
      botMsgObj.activityId ||
      next.activityId ||
      next.id;
  }

  // correlationId: only set if we don't already have one
  if (!next.correlationId && botMsgObj.correlationId) {
    next.correlationId = botMsgObj.correlationId;
  }

  // Text: only override if backend sent something non-empty
  if (botMsgObj.text?.trim()) {
    next.text = botMsgObj.text;
  }

  // Images: append new ones
  rnm_mergeImages(next, botMsgObj);

  // Followups: append
  if (Array.isArray(botMsgObj.followups) && botMsgObj.followups.length > 0) {
    next.followups = [...(next.followups || []), ...botMsgObj.followups];
  }

  next.loading = false;
  next.animateTyping = false;

  return next;
}

/* ---------------- 4) Create new bot bubble -------------------- */
function rnm_newBotBubble(botMsgObj, mergeKey) {
  return {
    ...botMsgObj,
    id: botMsgObj.id,
    activityId: botMsgObj.id,
    channelMessageId: botMsgObj.id,
    finalActivityId: botMsgObj.finalActivityId || botMsgObj.id,
    correlationId: mergeKey,
    loading: false,
    animateTyping: Boolean(botMsgObj.animateTyping),
  };
}

// -------------------------
//   Helper 1: user message
// -------------------------
function resolveIfUserMessage(list, userMsgObj, botMsgObj) {
  if (!userMsgObj) {
    return null;
  }
  return [...list, userMsgObj, ...(botMsgObj ? [botMsgObj] : [])];
}

// -------------------------
//   Helper 2: follow-up merge
// -------------------------

function rf_handleFinalChunk(existing, botMsgObj, idx, list) {
  const finalId =
    botMsgObj.finalActivityId || botMsgObj.activityId || botMsgObj.id;

  const sameFinalId = existing.finalActivityId === finalId || !finalId;
  const sameText =
    botMsgObj.text &&
    existing.text &&
    botMsgObj.text.trim() === existing.text.trim();

  const noExtraText = !botMsgObj.text || sameText;
  const noExtraSources = !botMsgObj.sources || botMsgObj.sources.length === 0;
  const noExtraFollowups =
    !botMsgObj.followups || botMsgObj.followups.length === 0;

  if (sameFinalId && noExtraText && noExtraSources && noExtraFollowups) {
    return list;
  }

  const updated = {
    ...existing,
    id: existing.id,
    activityId: existing.activityId,
    channelMessageId: existing.channelMessageId,
    finalActivityId: finalId || existing.finalActivityId,
  };

  return [...list.slice(0, idx), updated, ...list.slice(idx + 1)];
}

function rf_stripDuplicateText(existing, botMsgObj) {
  const sameText =
    botMsgObj.text &&
    existing.text &&
    botMsgObj.text.trim() === existing.text.trim();

  if (!sameText) {
    return botMsgObj;
  }

  return {
    ...botMsgObj,
    text: '',
    sources: [],
    followups: [],
  };
}

function rnm_isExactSameFollowUp(existing, botMsgObj) {
  const sameText =
    (botMsgObj.text || '').trim() === (existing.text || '').trim();

  const sameImages =
    JSON.stringify(botMsgObj.images || []) ===
    JSON.stringify(existing.images || []);

  const sameSources =
    JSON.stringify(botMsgObj.sources || []) ===
    JSON.stringify(existing.sources || []);

  const sameFollowups =
    JSON.stringify(botMsgObj.followups || []) ===
    JSON.stringify(existing.followups || []);

  return sameText && sameImages && sameSources && sameFollowups;
}

function resolveFollowUp(list, botMsgObj, idx) {
  const existing = list[idx];
  // ---- HARD SKIP: identical follow-up ----
  if (idx !== -1 && rnm_isExactSameFollowUp(existing, botMsgObj)) {
    return list;
  }

  const hasImages =
    Array.isArray(botMsgObj.images) && botMsgObj.images.length > 0;

  // ---------------------------------------------
  //  1. Final text chunk (no images)
  // ---------------------------------------------
  if (!hasImages && idx !== -1) {
    return rf_handleFinalChunk(existing, botMsgObj, idx, list);
  }

  // ---------------------------------------------
  //  2. Image follow-up (duplicate text removal)
  // ---------------------------------------------
  if (idx !== -1) {
    botMsgObj = rf_stripDuplicateText(existing, botMsgObj);
  }

  const cleaned = rnm_sanitizeFollowUp(botMsgObj);
  cleaned.animateTyping = false;

  return cleaned;
}

// -------------------------
//   Helper 3: normal merge
// -------------------------
function resolveStandardMerge(list, botMsgObj, idx, mergeKey) {
  if (idx !== -1) {
    rnm_mergeBubble(list[idx], botMsgObj);
    return [...list];
  }

  return [...list, rnm_newBotBubble(botMsgObj, mergeKey)];
}

function isHistoryHydration(list) {
  return Array.isArray(list) && list.some((m) => m.loadedFromHistory === true);
}

function handleNullBot(list, userMsgObj, _isHistory) {
  if (userMsgObj) {
    return [...list, userMsgObj];
  }
  return list;
}

// ===================================================
//   MAIN function (now very small → low complexity)
// ===================================================
export function resolveNextMessages(base, userMsgObj, botMsgObj, ..._extra) {
  const list = Array.isArray(base) ? base : [];
  const historyMode = isHistoryHydration(list);

  // --------------------------------------------------
  // 1 — null botMsgObj guard
  // --------------------------------------------------
  if (!botMsgObj) {
    return handleNullBot(list, userMsgObj, historyMode);
  }

  // --------------------------------------------------
  // 2 — user-msg branch (LIVE ONLY)
  // --------------------------------------------------
  const isLiveUserInput = userMsgObj && !userMsgObj.loadedFromHistory;

  if (isLiveUserInput) {
    const userBranch = resolveIfUserMessage(list, userMsgObj, botMsgObj);
    if (userBranch) {
      return userBranch;
    }
  }

  // --------------------------------------------------
  // 3 — compute merge key
  // --------------------------------------------------
  const mergeKey =
    botMsgObj.message_id ||
    botMsgObj.replyToId ||
    botMsgObj.correlationId ||
    botMsgObj.trueActivityId ||
    botMsgObj.finalActivityId ||
    botMsgObj.activityId ||
    botMsgObj.id;

  const idx = list.findIndex((m) => {
    if (m.type !== 'bot') {
      return false;
    }

    const candidates = [
      m.correlationId,
      m.activityId,
      m.finalActivityId,
      m.channelMessageId,
      m.id,
    ].filter(Boolean);

    return candidates.includes(mergeKey);
  });

  // --------------------------------------------------
  // 4 — follow-up branch
  // --------------------------------------------------
  if (rnm_isFollowUp(list, botMsgObj)) {
    const followUpResult = resolveFollowUp(list, botMsgObj, idx);

    if (Array.isArray(followUpResult)) {
      return followUpResult;
    }

    if (idx !== -1) {
      rnm_mergeBubble(list[idx], followUpResult);
      return [...list];
    }

    botMsgObj = followUpResult;
  }

  // --------------------------------------------------
  // 5 — null safety
  // --------------------------------------------------
  if (!botMsgObj) {
    return list;
  }

  // --------------------------------------------------
  // 6 — normal merge
  // --------------------------------------------------
  return resolveStandardMerge(list, botMsgObj, idx, mergeKey);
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
      // Use Date.UTC to treat inputs as UTC
      return Date.UTC(yyyy, mm - 1, dd, hh, min, ss || 0);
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
  const userWhen = parseEpochOrDateString(null, m?.QUERY_DATE, m?.QUERY_TIME);

  const botWhen = parseEpochOrDateString(null, m?.QUERY_DATE, m?.RESPONSE_TIME);

  const userTime = userWhen ? toDisplayTime(userWhen) : '';
  const botTime = botWhen ? toDisplayTime(botWhen) : '';

  const userText = pickFirstString(m, [
    'QUERY_TEXT',
    'USER_QUERY',
    'USER_INPUT',
    'QUESTION',
    'PROMPT',
    'QUERY',
  ]);

  const botText = pickFirstString(m, ['BOT_RESPONSE', 'BOT_TEXT', 'RESPONSE']);

  let images;
  if (Array.isArray(m?.IMAGES)) {
    images = m.IMAGES;
  } else if (typeof m?.IMAGES === 'string' && m.IMAGES.trim()) {
    images = [m.IMAGES.trim()];
  } else {
    images = [];
  }

  const sources = Array.isArray(m?.SOURCES) ? m.SOURCES : [];

  let followups;
  if (Array.isArray(m?.FOLLOW_UPS)) {
    followups = m.FOLLOW_UPS;
  } else if (Array.isArray(m?.FOLLOWUPS)) {
    followups = m.FOLLOWUPS;
  } else {
    followups = [];
  }

  const out = [];

  if (userText) {
    out.push({
      id: `${m?.MESSAGE_ID || crypto.randomUUID()}__user`,
      type: 'user',
      text: userText,

      time: userTime,
      _when: userWhen,
    });
  }

  if (botText) {
    const messageId = m?.MESSAGE_ID || crypto.randomUUID();

    out.push({
      id: `${messageId}__bot`,
      type: 'bot',

      finalActivityId: messageId,
      activityId: messageId,
      trueActivityId: messageId,
      correlationId: messageId,

      text: botText,
      images,
      sources,
      followups,

      time: botTime,
      _when: botWhen,

      thumbFeedback: m?.THUMB_FEEDBACK || null,
      loadedFromHistory: true,

      loading: false,
      animateTyping: false,
    });
  }

  return out;
}

export function normalizeBackendMessages(list) {
  if (!Array.isArray(list)) {
    return [];
  }

  let seq = 0;
  const flat = [];

  for (const rec of list) {
    const msgs = mapRecordToMessages(rec);
    for (const m of msgs) {
      flat.push({ ...m, _seq: seq++ });
    }
  }

  flat.sort((a, b) => {
    const aw = Number.isFinite(a._when) ? a._when : Number.MAX_SAFE_INTEGER;
    const bw = Number.isFinite(b._when) ? b._when : Number.MAX_SAFE_INTEGER;

    if (aw !== bw) {
      return aw - bw;
    }

    //  final deterministic tie-break (preserves original order)
    return a._seq - b._seq;
  });

  // strip helper field
  return flat.map(({ _seq, ...m }) => m);
}

/* Avoid duplicate literal via constants */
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

export function deriveTitle(mappedMessages) {
  const first = getFirstUserMessage(mappedMessages);

  if (!first?.text) {
    return UNTITLED_SESSION_TITLE;
  }

  const txt = first.text.trim();
  return txt.length > 60 ? `${txt.slice(0, 60)}…` : txt;
}

export function updateOrInsertSession(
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

      if (!s.title || s.title === UNTITLED_SESSION_TITLE) {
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
export function extractFilter(backendMessages) {
  if (!Array.isArray(backendMessages) || backendMessages.length === 0) {
    return null;
  }

  const last = backendMessages.at(-1);
  return last?.FILTER ?? backendMessages[0]?.FILTER ?? null;
}

export function mapFilter(filterObj) {
  if (!filterObj) {
    return {
      businessUnit: '',
      businessUnitId: '',
      fleet: '',
      fleetPath: '',
      vessel: '',
      vesselPath: '',
      documentType: '',
      documentTypePath: '',
    };
  }

  const businessUnit = filterObj.BU?.name || '';
  const businessUnitId = filterObj.BU?.id || '';

  const rawFleet = filterObj.Fleet;
  const fleet = typeof rawFleet === 'string' ? rawFleet : rawFleet?.name || '';

  const rawVessel = filterObj.Vessel;
  const vessel =
    typeof rawVessel === 'string' ? rawVessel : rawVessel?.name || '';

  const rawDoc = filterObj.DocumentFolderType;
  const documentType = typeof rawDoc === 'string' ? rawDoc : rawDoc?.name || '';

  const fleetPath = fleet;
  const vesselPath = fleet && vessel ? `${fleet}/${vessel}` : '';
  const documentTypePath =
    fleet && vessel && documentType ? `${fleet}/${vessel}/${documentType}` : '';

  return {
    businessUnit,
    businessUnitId,
    fleet,
    fleetPath,
    vessel,
    vesselPath,
    documentType,
    documentTypePath,
  };
}

function deriveTurnKey(msg) {
  if (msg.finalActivityId || msg.trueActivityId || msg.activityId) {
    return msg.finalActivityId || msg.trueActivityId || msg.activityId;
  }

  if (typeof msg.id === 'string') {
    return msg.id.replace(/__(user|bot)$/, '');
  }

  return null;
}

export function pairMessagesByTurn(messages) {
  const turnMap = new Map();

  for (const msg of messages) {
    const key = deriveTurnKey(msg);
    if (!key) {
      continue;
    }

    const entry = turnMap.get(key) || { user: null, bot: null };

    if (msg.type === 'user') {
      entry.user = msg;
    } else if (msg.type === 'bot') {
      entry.bot = msg;
    }

    turnMap.set(key, entry);
  }

  const ordered = [];

  for (const entry of turnMap.values()) {
    if (entry.user) {
      ordered.push(entry.user);
    }
    if (entry.bot) {
      ordered.push(entry.bot);
    }
  }

  return ordered;
}
