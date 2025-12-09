import axios from 'axios';
import PropTypes from 'prop-types';
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { v4 as uuid } from 'uuid';

import {
  filterGuard,
  TEMP_DOC_API,
  DELETE_TEMP_DOC_API,
  CORRELATION_HEADER,
} from '../chatbot.constants.js';
import {
  createDirectLine,
  createHandleBotActivity,
  buildUserMessage,
  buildPayload,
  areFiltersEqual,
  resolveBusinessUnitSiteId,
  extractLast5Pairs,
} from './ChatArea.helpers.js';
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

/* re-export for existing imports from ChatArea.jsx */
export { filterGuard } from '../chatbot.constants.js';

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
  chatStarted,
  onTypingComplete,
  disableInput,
  isPreviewMode,
  isTemporary,
  setIsTemporary,
}) {
  // const [isTemporary, setIsTemporary] = useState(false);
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
  const userEmail = user?.email || user?.username || '';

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
        `${correlationId} | ${email} | FE | delete temp doc | /api/deleteTempDoc`
      );

      const payload = {
        user_email: userEmail,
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
        `${correlationId} | ${email} | FE | delete temp doc success | /api/deleteTempDoc`
      );
    } catch (error) {
      logUIError(
        `${correlationId} | ${email} | FE | delete temp doc error | /api/deleteTempDoc | Error: ${error.message}`
      );
    }
  };

  /* ---------------- BOT ACTIVITY HANDLER ---------------- */

  const handleBotActivity = useCallback(
    (activity) => {
      createHandleBotActivity(
        directLineRef,
        sessionRef,
        messageWatermarks,
        addMessageToSession
      )(activity);

      if (
        activity.type === 'message' &&
        activity.from?.id !== directLineRef.current?.userId
      ) {
        setIsBotStreaming(true);
      }

      // === FINAL CHUNK DETECTION ===
      // 1) Chunk ID + message_id-based final chunk detection (this part can stay)
      const botChunkId = activity?.id;
      const streamMessageId = activity?.channelData?.message_id;
      const rootId = streamMessageId?.split('|')[0];

      const isFinalChunk =
        rootId && botChunkId?.startsWith(rootId) && /\|\d{7}$/.test(botChunkId);

      // 2) Frontend-only latency state (we control this)
      const latencyState = window.__chatLatency || {};
      const corr = latencyState.corr;
      const sentAt = latencyState.sentAt;

      if (isFinalChunk && corr && sentAt) {
        const receivedAt = Date.now();
        const durationMs = receivedAt - sentAt;

        logUIEvent(
          `${corr} | ${userEmail} | FE | Query_response_time | ${durationMs}ms`
        );

        // clear in-flight latency
        window.__chatLatency = null;

        setIsBotStreaming(false);
        setIsBotLocked(false);
      }
    },
    [addMessageToSession]
  );

  /* ---------------- Initialize DirectLine ---------------- */
  useEffect(() => {
    // Avoid double subscription during React StrictMode re-renders
    if (subscriptionRef.current) {
      return () => {}; // consistent cleanup
    }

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
      } catch (error) {
        console.error('DirectLine init error', error);
      }
    };

    initConnection();

    return () => {
      active = false;

      if (subscriptionRef.current?.unsubscribe) {
        subscriptionRef.current.unsubscribe();
      }

      // cleanup state
      subscriptionRef.current = null;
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

  // Reset input box whenever session changes (normal or temporary)
  useEffect(() => {
    setResetInputKey((prev) => prev + 1);
  }, [currentSessionId]);

  /* ---------------- TEMP DOC API CALL ---------------- */
  const sendTempDocRequest = async (safeText, input, sessionId) => {
    let correlationId = generateCorrelationId();
    const userData = JSON.parse(localStorage.getItem('user') || '{}');
    const email = userData?.username || userData?.email;

    try {
      logUIEvent(
        `${correlationId} | ${email} | FE | temp doc upload | /api/tempDoc`
      );

      const history = [
        ...tempChatHistoryRef.current,
        { user_type: 'User', message: safeText },
      ];

      let fileBase64 = null;
      let filetype = null;

      if (input?.file) {
        const { base64, name } = input.file;
        fileBase64 = base64;
        filetype = name.split('.').pop().toLowerCase();
      }

      const payload = {
        user_query: safeText,
        chat_history: history,
        file_base64: fileBase64,
        user_email: userEmail,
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
        `${correlationId} | ${email} | FE | temp doc upload success | /api/tempDoc`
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
        `${correlationId} | ${email} | FE | temp doc upload error | /api/tempDoc | Error: ${error.message}`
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
      const mappedFilters = { ...activeFilters };

      if (mappedFilters.businessUnitId && user?.userBusinessUnits) {
        mappedFilters.businessUnitId = resolveBusinessUnitSiteId(
          mappedFilters.businessUnitId,
          user.userBusinessUnits
        );
      }

      // NEW: build last 5 context pairs BEFORE sending to backend
      const historyPairs = extractLast5Pairs(liveMessages);

      const payload = buildPayload(
        safeText,
        input,
        sessionId,
        userEmail,
        mappedFilters,
        user,
        historyPairs // SEND TO PAYLOAD
      );

      const correlationId2 = generateCorrelationId();

      // Single in-flight latency tracker
      window.__chatLatency = {
        corr: correlationId2,
        sentAt: Date.now(),
      };

      try {
        const payloadString = JSON.stringify(payload);
        logUIEvent(
          `${correlationId2} | ${userEmail} | FE | payload snapshot | inputbox | ${payloadString}`
        );
      } catch (error) {
        logUIError(
          `${correlationId2} | ${userEmail} | FE | payload stringify error | inputbox | ${error.message}`
        );
      }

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
      // ignore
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
    setIsBotStreaming(false);
    setIsBotLocked(false);
    if (onTypingComplete) {
      onTypingComplete();
    }
  }, [onTypingComplete]);

  const shouldShowChatBox = useMemo(() => {
    return !isTemporary && (Boolean(currentSessionId) || Boolean(chatStarted));
  }, [isTemporary, currentSessionId, chatStarted]);

  /* ---------------- Render ---------------- */
  return (
    <div className="chat-area">
      <FilterSection
        activeFilters={activeFilters}
        isPreviewMode={isPreviewMode}
        isTemporary={isTemporary}
        onFiltersChange={(next) => {
          const safeNext = next || {};
          const prev = activeFilters || {};

          if (filterGuard.skip) {
            filterGuard.skip = false;
            return;
          }

          if (areFiltersEqual(prev, safeNext)) {
            return;
          }

          setActiveFilters(safeNext);
        }}
        onTemporaryToggle={async (checked) => {
          setIsTemporary(checked);
          handleTemporaryChatToggle(checked);
          setResetInputKey((prev) => {
            return prev + 1;
          });

          if (checked) {
            setCurrentSessionId('TEMP');
            tempSessionIdRef.current = uuid();
            tempChatHistoryRef.current = [];
            setIsBotStreaming(false);
          } else {
            await deleteTempDoc();
            tempChatHistoryRef.current = [];
            tempSessionIdRef.current = null;
            setCurrentSessionId(null);

            addMessageToSession('TEMP', null, null, { resetSession: true });

            setIsBotStreaming(false);
            setResetInputKey((prev) => {
              return prev + 1;
            });
            setChatStarted(false);
          }
        }}
      />
      <div className="chat-body">
        {isTemporary ? (
          <>
            {(!liveMessages || liveMessages.length === 0) && !chatStarted ? ( // 👈 updated
              <>
                <WelcomeScreen isTemporary />
                <div className="input-wrapper">
                  <InputBox
                    allowFileOnly
                    allowedFileTypes={[
                      'pdf',
                      'doc',
                      'docx',
                      'txt',
                      'xls',
                      'xlsx',
                    ]}
                    disableInput={disableInput}
                    isBotResponding={isBotLocked}
                    isTemporary={true}
                    resetInputTrigger={resetInputKey}
                    onSend={handleUserMessage}
                  />
                </div>
              </>
            ) : (
              <>
                <ChatBox
                  isTemporarySession
                  currentSessionId="TEMP"
                  isBotTyping={isBotStreaming}
                  liveMessages={Array.isArray(liveMessages) ? liveMessages : []}
                  onTypingDone={handleTypingDone}
                />
                <div className="input-wrapper">
                  <InputBox
                    allowFileOnly
                    deleteTempDocBeforeUpload={deleteTempDoc}
                    disableInput={disableInput}
                    isBotResponding={isBotLocked}
                    isTemporary={true}
                    resetInputTrigger={resetInputKey}
                    onSend={handleUserMessage}
                  />
                </div>
              </>
            )}
          </>
        ) : (
          <>
            {shouldShowChatBox ? (
              <>
                <ChatBox
                  currentSessionId={currentSessionId}
                  isBotTyping={isBotStreaming}
                  isTemporarySession={false}
                  liveMessages={Array.isArray(liveMessages) ? liveMessages : []}
                  onTypingDone={handleTypingDone}
                />
                <div className="input-wrapper">
                  <InputBox
                    allowFileOnly={false}
                    allowedFileTypes={['png', 'jpg', 'jpeg']}
                    disableInput={disableInput}
                    isBotResponding={isBotLocked}
                    isTemporary={false}
                    resetInputTrigger={resetInputKey}
                    onSend={handleUserMessage}
                  />
                </div>
              </>
            ) : (
              <>
                <WelcomeScreen />
                <div className="input-wrapper">
                  <InputBox
                    allowFileOnly={false}
                    allowedFileTypes={['png', 'jpg', 'jpeg']}
                    disableInput={disableInput}
                    isBotResponding={isBotLocked}
                    isTemporary={false}
                    resetInputTrigger={resetInputKey}
                    onSend={handleUserMessage}
                  />
                </div>
              </>
            )}
          </>
        )}
        {toast.show && (
          <Toast
            message={toast.message}
            show={toast.show}
            type={toast.type}
            onClose={() =>
              setToast((prev) => ({
                ...prev,
                show: false,
              }))
            }
          />
        )}
      </div>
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
  chatStarted: PropTypes.bool,
  onTypingComplete: PropTypes.func,
  disableInput: PropTypes.bool,
  isPreviewMode: PropTypes.bool,
  isTemporary: PropTypes.bool,
  setIsTemporary: PropTypes.func,
};
