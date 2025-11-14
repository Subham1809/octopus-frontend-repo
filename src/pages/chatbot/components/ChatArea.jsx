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

/* ---------------- Utility helpers ---------------- */
const toArray = (val) => (Array.isArray(val) ? val : val ? [val] : []);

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

/*     NEW ENDPOINT: deleteTempDoc */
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
    //   NEW — Read backend JWT from storage
    const userData = JSON.parse(localStorage.getItem('user') || '{}');
    const backendToken = userData?.backendToken || '';

    //   UPDATED — Pass JWT to DirectLine token endpoint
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
    if (!token) throw new Error('Token not received from backend');

    setToken(token);

    const directLine = new DirectLine({
      token,
      webSocket: true,
    });

    directLine.userId = userId;

    const subscription = directLine.activity$.subscribe({
      next: onActivity,
      error: (err) => console.error('[DirectLine Stream Error]', err),
    });

    console.log('  DirectLine connection established');
    return { directLine, subscription };
  } catch (err) {
    console.error(`[DirectLine Init Error ${retryCount}]`, err);

    if (retryCount < 3) {
      await new Promise((res) => setTimeout(res, 2000));
      return createDirectLine(onActivity, userId, setToken, retryCount + 1);
    }

    throw err;
  }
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
  const [directLineToken, setDirectLineToken] = useState(null);

  const directLineRef = useRef(null);
  const subscriptionRef = useRef(null);
  const sessionRef = useRef(null);
  const dlSessionId = useRef(uuid()).current;

  const messageWatermarks = useRef({});
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const user_email = user?.email || user?.username || '';

  /*   NEW: Temporary Chat Session ID + History */
  const tempSessionIdRef = useRef(null);
  const tempChatHistoryRef = useRef([]);

  /*     NEW FUNCTION: deleteTempDoc API call */
  const deleteTempDoc = async () => {
    try {
      const userData = JSON.parse(localStorage.getItem('user') || '{}');

      const payload = {
        user_email: user_email,
        sessionId: tempSessionIdRef.current,
      };

      await axios.post(DELETE_TEMP_DOC_API, payload, {
        headers: {
          Authorization: `Bearer ${userData.backendToken}`,
          'Content-Type': 'application/json',
        },
      });
    } catch (err) {
      console.error('  deleteTempDoc ERROR', err);
    }
  };

  /* ---------------- Handle Bot Activity (unchanged) ---------------- */
  const handleBotActivity = useCallback(
    (activity) => {
      if (activity.type !== 'message') return;

      const selfId = directLineRef.current?.userId;
      if (activity.from?.id === selfId) return;

      const sessionId = sessionRef.current;
      if (!sessionId) return;

      const cd = activity.channelData || {};
      const botText = String(cd.bot_response || activity.text || '').trim();

      const imgs = Array.isArray(cd.image_urls)
        ? cd.image_urls
        : typeof cd.image_urls === 'string' && cd.image_urls.trim()
          ? [cd.image_urls.trim()]
          : [];

      const citations = Array.isArray(cd.citations)
        ? cd.citations.filter(
            (c) =>
              c &&
              (c.web_url ||
                c.url ||
                c.file_name ||
                c.title ||
                (Array.isArray(c.page_number) && c.page_number.length))
          )
        : [];

      const faqs = Array.isArray(cd.faqs)
        ? cd.faqs.filter((f) => typeof f === 'string' && f.trim() !== '')
        : [];

      if (!botText && !citations.length && !faqs.length && !imgs.length) return;

      const botActivityId = activity.id || `${Date.now()}`;

      const correlationId = cd.message_id || botActivityId;

      const existingMsgKey = `${sessionId}::${botActivityId}`;
      const lastEntry = messageWatermarks.current[existingMsgKey];
      const isUpdate = !!lastEntry;

      if (!isUpdate) {
        messageWatermarks.current[existingMsgKey] = {
          text: botText,
          imgs,
        };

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
      } else {
        const prev = messageWatermarks.current[existingMsgKey];
        const nextText =
          botText && botText.startsWith(prev.text)
            ? botText.slice(prev.text.length)
            : botText;

        const newImgs = imgs.filter((i) => !prev.imgs.includes(i));

        messageWatermarks.current[existingMsgKey] = {
          text: botText || prev.text,
          imgs: [...new Set([...prev.imgs, ...imgs])],
        };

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
            images: newImgs.length ? newImgs : [],
            sources: newImgs.length ? [] : citations,
            followups: newImgs.length ? [] : faqs,
            from: activity.from,
            channelId: activity.channelId,
            loading: false,
            animateTyping: false,
          },
          { mergeOnText: true }
        );
      }

      setIsBotTyping(false);
    },
    [addMessageToSession]
  );

  /* ---------------- Initialize DirectLine (unchanged) ---------------- */
  useEffect(() => {
    let active = true;
    const initConnection = async () => {
      try {
        const { directLine, subscription } = await createDirectLine(
          handleBotActivity,
          dlSessionId,
          setDirectLineToken
        );
        if (!active) return;
        directLineRef.current = directLine;
        subscriptionRef.current = subscription;
      } catch (err) {
        console.error('[ChatArea] Failed to init DirectLine:', err);
      }
    };
    initConnection();

    return () => {
      active = false;
      if (subscriptionRef.current?.unsubscribe)
        subscriptionRef.current.unsubscribe();
      directLineRef.current = null;
    };
  }, [handleBotActivity, dlSessionId]);

  useEffect(() => {
    if (directLineRef.current) sessionRef.current = currentSessionId;
  }, [currentSessionId]);

  /* ---------------- TEMP DOC API CALL (unchanged) ---------------- */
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
    } catch (err) {
      console.error('TEMP ERROR:', err);

      let fallbackText = 'Bot is unable to process your request.';

      try {
        const raw = err?.response?.data;
        if (typeof raw === 'string') {
          fallbackText = raw;
        } else if (raw?.answer) {
          fallbackText = raw.answer;
        }
      } catch (_) {}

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

  /* ---------------- Handle User Message (unchanged) ---------------- */
  const handleUserMessage = async (input) => {
    const safeText = (typeof input === 'string' && input) || input?.text || '';
    if (!safeText.trim() && !input?.file) return;

    if (!isTemporary) {
      if (!activeFilters?.businessUnit) {
        alert('Please select Business Unit before sending a query.');
        return;
      }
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
              size: input.file.size || null,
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

    // normal chat
    const userMsg = {
      type: 'user',
      text: safeText,
      file: input?.file
        ? {
            base64: input.file.base64,
            name: input.file.name,
            mimeType: input.file.type,
            size: input.file.size || null,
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

    const tempBotId = `bot_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    messageWatermarks.current[tempBotId] = 0;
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
          size: input.file.size || null,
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
          next: () => console.log('Message sent →', tempBotId),
          error: (err) => console.error('[DirectLine Send Error]', err),
        });
    } catch (err) {
      console.error('[ChatArea] Failed to send activity:', err);
    }
  };

  /* ---------------- Render ---------------- */
  return (
    <div className="chat-area">
      <FilterSection
        filters={activeFilters}
        isTemporary={isTemporary}
        onFiltersChange={setActiveFilters}
        onTemporaryToggle={async (checked) => {
          setIsTemporary(checked);
          handleTemporaryChatToggle?.(checked);
          setCurrentSessionId(checked ? 'TEMP' : null);

          if (checked) {
            tempSessionIdRef.current = uuid();
            tempChatHistoryRef.current = [];
          }

          /*     WHEN EXITING TEMP CHAT → CALL deleteTempDoc BEFORE CLEARING */
          if (!checked) {
            await deleteTempDoc();

            tempChatHistoryRef.current = [];
            tempSessionIdRef.current = null;

            addMessageToSession('TEMP', null, null, { resetSession: true });

            Object.keys(messageWatermarks.current).forEach((key) => {
              if (key.startsWith('TEMP::'))
                delete messageWatermarks.current[key];
            });
          }
        }}
      />

      {isTemporary ? (
        <>
          {!liveMessages || liveMessages.length === 0 ? (
            <>
              <WelcomeScreen isTemporary />
              <InputBox onSend={handleUserMessage} />
            </>
          ) : (
            <>
              <ChatBox
                currentSessionId="TEMP"
                liveMessages={Array.isArray(liveMessages) ? liveMessages : []}
                isBotTyping={isBotTyping}
                onTypingComplete={onTypingComplete}
                isTemporarySession={true}
              />
              <InputBox onSend={handleUserMessage} />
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
              <InputBox onSend={handleUserMessage} />
            </>
          ) : (
            <>
              <WelcomeScreen />
              <InputBox onSend={handleUserMessage} />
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
