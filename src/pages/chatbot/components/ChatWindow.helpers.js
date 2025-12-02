// ChatWindow.helpers.js
import { UNTITLED_SESSION_TITLE } from '../chatbot.constants.js';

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
    id: existing.id,
    activityId: existing.activityId,
    channelMessageId: existing.channelMessageId || existing.id,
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
    id: botMsgObj.id,
    activityId: botMsgObj.id,
    channelMessageId: botMsgObj.id,
    correlationId: mergeKey,
    loading: false,
    animateTyping: Boolean(botMsgObj.animateTyping),
  };
}

/* ===============================================================
   MAIN RESOLVER — streaming merge logic
   =============================================================== */
export function resolveNextMessages(base, userMsgObj, botMsgObj, ..._extra) {
  const list = Array.isArray(base) ? base : [];

  if (userMsgObj) {
    return [...list, userMsgObj, ...(botMsgObj ? [botMsgObj] : [])];
  }

  if (rnm_isFollowUp(list, botMsgObj)) {
    const hasImages =
      Array.isArray(botMsgObj.images) && botMsgObj.images.length > 0;

    botMsgObj.animateTyping = false;
    delete botMsgObj.animateTyping;

    const cleaned = rnm_sanitizeFollowUp(botMsgObj);
    cleaned.animateTyping = false;

    if (!hasImages) {
      return list;
    }

    botMsgObj = cleaned;
  }

  if (!botMsgObj) {
    return list;
  }

  const mergeKey =
    botMsgObj.correlationId || botMsgObj.activityId || botMsgObj.id;

  const idx = list.findIndex(
    (m) => m.type === 'bot' && m.correlationId === mergeKey
  );

  if (idx !== -1) {
    const merged = rnm_mergeBubble(list[idx], botMsgObj);
    return [...list.slice(0, idx), merged, ...list.slice(idx + 1)];
  }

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

export function normalizeBackendMessages(list) {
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
  if (backendMessages?.[0]?.FILTER) {
    return backendMessages[0].FILTER;
  }
  if (backendMessages?.data?.FILTER) {
    return backendMessages.data.FILTER;
  }
  return null;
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
