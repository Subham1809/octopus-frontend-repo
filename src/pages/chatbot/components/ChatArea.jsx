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
  // buildFilterSnapshot,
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

export { filterGuard } from '../chatbot.constants.js';
/**
 * Extracts and maps filter data from bot response channelData
 * Returns null if Chitchat_flag is true or no filter data present
 */
export function mapFilterFromResponse(channelData, userBusinessUnits = []) {
  // Only process non-chitchat responses
  if (!channelData || channelData.Chitchat_flag !== false) {
    return null;
  }

  const { business_unit, fleet, vessel, document_type } = channelData;

  // Must have at least business unit to be valid
  if (!business_unit) {
    return null;
  }

  // Map business unit name to ID
  let businessUnitId = '';
  const buMatch = userBusinessUnits.find((u) => {
    const configName = u.sharepointConfig?.name;
    return (
      configName && configName.toLowerCase() === business_unit.toLowerCase()
    );
  });

  if (buMatch) {
    businessUnitId = buMatch.id;
  }

  // Build filter paths
  const fleetPath = fleet || '';
  const vesselPath = fleet && vessel ? `${fleet}/${vessel}` : '';
  const documentTypePath =
    fleet && vessel && document_type
      ? `${fleet}/${vessel}/${document_type}`
      : '';

  return {
    businessUnit: business_unit || '',
    businessUnitId: businessUnitId || '',
    fleet: fleet || '',
    fleetPath: fleetPath || '',
    vessel: vessel || '',
    vesselPath: vesselPath || '',
    documentType: document_type || '',
    documentTypePath: documentTypePath || '',
    fullPath: documentTypePath || vesselPath || fleetPath || '',
  };
}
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
  previewUser,
  isTemporary,
  setIsTemporary,
  activeWriteSessionIdRef,
  isBotStreamingRef,
  isBotStreaming,
}) {
  // const [isBotStreaming, setIsBotStreaming] = useState(false);
  const directLineTokenRef = useRef(null);

  const [resetInputKey, setResetInputKey] = useState(0);

  const directLineRef = useRef(null);
  const subscriptionRef = useRef(null);
  const sessionRef = useRef(null);
  const dlSessionId = useRef(uuid()).current;

  const messageWatermarks = useRef({});
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const userEmail = previewUser?.email || user?.email || user?.username || '';

  const tempSessionIdRef = useRef(null);
  const tempChatHistoryRef = useRef([]);
  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'warning',
  });

  const [isQueryLocked, setIsQueryLocked] = useState(false);
  const [payloadFleets, setPayloadFleets] = useState([]);

  const tempFileUploadedRef = useRef(false);
  const lastTempFileHashRef = useRef(null);
  const tempDocAbortRef = useRef(null);

  //  Add this ref to hold the latest setActiveFilters
  const setActiveFiltersRef = useRef(setActiveFilters);

  //  Keep ref updated
  useEffect(() => {
    setActiveFiltersRef.current = setActiveFilters;
  }, [setActiveFilters]);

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

      // allow next file upload to be sent again
      tempFileUploadedRef.current = false;
      lastTempFileHashRef.current = null;
    } catch (error) {
      logUIError(
        `${correlationId} | ${email} | FE | delete temp doc error | /api/deleteTempDoc | Error: ${error.message}`
      );

      // Even if delete fails, still unlock upload state
      tempFileUploadedRef.current = false;
      lastTempFileHashRef.current = null;
    }
  };

  /* ---------------- BOT ACTIVITY HANDLER ---------------- */
  const handleBotActivity = useCallback(
    (activity) => {
      // === STEP 1: CHECK FOR FILTER AUTO-SELECTION ===
      if (
        activity.type === 'message' &&
        activity.from?.id !== directLineRef.current?.userId &&
        !isTemporary // Don't apply filters in temporary mode
      ) {
        const filterData = mapFilterFromResponse(
          activity.channelData,
          user?.userBusinessUnits || []
        );

        if (filterData) {
          setToast({
            show: true,
            message: activity.channelData.response,
            type: 'warning',
            duration: 5000,
          });
          const correlationId = generateCorrelationId();
          const userData = JSON.parse(localStorage.getItem('user') || '{}');
          const email = userData?.username || userData?.email;
          logUIEvent(
            `${correlationId} | ${email} | FE | Got Filter from Stream | Filters: ${filterData}`
          );
          //  Use ref instead of direct setActiveFilters
          setActiveFiltersRef.current(filterData);
        }
      }

      // === STEP 2: PROCESS MESSAGE NORMALLY ===
      const wrappedAddMessage = (sessionId, userMsg, botMsg, options) => {
        if (botMsg) {
          botMsg.sessionId = sessionRef.current;
        }
        addMessageToSession(sessionId, userMsg, botMsg, options);
      };

      createHandleBotActivity(
        directLineRef,
        sessionRef,
        messageWatermarks,
        wrappedAddMessage,
        () => activeWriteSessionIdRef?.current || sessionRef.current
      )(activity);

      if (
        activity.type === 'message' &&
        activity.from?.id !== directLineRef.current?.userId
      ) {
        // setIsBotStreaming(true);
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
          (token) => {
            directLineTokenRef.current = token;
          }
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

  // Reset input box whenever session changes (normal or temporary)
  useEffect(() => {
    setResetInputKey((prev) => prev + 1);
  }, [currentSessionId]);

  const cancelPreviousTempRequest = () => {
    if (tempDocAbortRef.current) {
      tempDocAbortRef.current.abort();
      tempDocAbortRef.current = null;
    }
  };

  const buildTempPayload = (safeText, input) => {
    const newUserEntry = { user_type: 'User', message: safeText };
    const history = [...tempChatHistoryRef.current, newUserEntry];

    let fileBase64 = null;
    let filetype = null;

    if (input?.file) {
      const { base64, name } = input.file;
      const fileHash = `${name}_${base64?.length}`;
      const isNewFile = lastTempFileHashRef.current !== fileHash;

      if (!tempFileUploadedRef.current || isNewFile) {
        fileBase64 = base64;
        filetype = name.split('.').pop().toLowerCase();

        tempFileUploadedRef.current = true;
        lastTempFileHashRef.current = fileHash;
      }
    }

    return {
      payload: {
        user_query: safeText,
        chat_history: history,
        file_base64: fileBase64,
        user_email: userEmail,
        filetype,
        session_id: tempSessionIdRef.current,
      },
      history,
    };
  };

  const handleTempSuccess = (sessionId, botText, history) => {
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
    ].slice(-15);
  };

  const handleTempError = (error, correlationId, email) => {
    if (axios.isCancel?.(error) || error.name === 'CanceledError') {
      return;
    }

    logUIError(
      `${correlationId} | ${email} | FE | temp doc upload error | /api/tempDoc | Error: ${error.message}`
    );

    let fallbackText = 'Bot is unable to process your request.';
    const raw = error?.response?.data;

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
  };

  /* ---------------- TEMP DOC API CALL ---------------- */
  const sendTempDocRequest = async (safeText, input, sessionId) => {
    cancelPreviousTempRequest();

    const controller = new AbortController();
    tempDocAbortRef.current = controller;

    let correlationId = generateCorrelationId();
    const userData = JSON.parse(localStorage.getItem('user') || '{}');
    const email = userData?.username || userData?.email;

    try {
      logUIEvent(
        `${correlationId} | ${email} | FE | temp doc upload | /api/tempDoc`
      );

      const { payload, history } = buildTempPayload(safeText, input);

      const res = await axios.post(TEMP_DOC_API, payload, {
        signal: controller.signal,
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

      handleTempSuccess(
        sessionId,
        res?.data?.answer || 'No response received.',
        history
      );
    } catch (error) {
      handleTempError(error, correlationId, email);
    }
  };

  /* ---------------- Handle User Message (Refactored) ---------------- */

  const handleTemporaryMessage = async (safeText, input) => {
    const sessionId = 'TEMP';
    // TEMP FIX: Do NOT attach file to user message after upload
    let userMsg = buildUserMessage(safeText, input);

    // If it's a temp chat and file was already uploaded once, remove file from the UI message
    if (tempSessionIdRef.current) {
      userMsg = { ...userMsg, file: null };
    }

    const isFileOnlyUpload = !safeText?.trim() && input?.file;

    if (!isFileOnlyUpload) {
      createSessionFromMessage(safeText, userMsg, null, true);
    }
    setChatStarted(true);
    isBotStreamingRef.current = true;
    setIsQueryLocked(true);
    {
      const corr = generateCorrelationId();
      logUIEvent(`${corr} | ${userEmail} | FE | Temp send message | inputbox`);
    }
    await sendTempDocRequest(safeText, input, sessionId);
    isBotStreamingRef.current = false; //  end when API completes
    setIsQueryLocked(false);
  };

  const handleNormalMessage = (safeText, input) => {
    /* ---------------------------------------------------
     1) Normalize filters BEFORE building user message
     → Replace BU ID with correct siteId,
       and freeze this snapshot for this turn
  --------------------------------------------------- */
    const mappedFilters = { ...activeFilters };

    mappedFilters.businessUnitId = resolveBusinessUnitSiteId(
      mappedFilters.businessUnitId,
      user?.userBusinessUnits || []
    );

    // Freeze filters into this user message (per-turn snapshot)
    const userMsg = {
      ...buildUserMessage(safeText, input),
      filters: { ...mappedFilters },
    };

    /* ---------------------------------------------------
     2) Append user message to session
  --------------------------------------------------- */
    let sessionId = currentSessionId;
    if (sessionId) {
      addMessageToSession(sessionId, userMsg, null);
    } else {
      sessionId = createSessionFromMessage(safeText, userMsg, null, false);
    }

    const tempBotId = `bot_${Date.now()}_${uuid()}`;
    setChatStarted(true);
    isBotStreamingRef.current = true;
    setIsQueryLocked(true);
    try {
      /* ---------------------------------------------------
       3) Update active filters in UI if changed
    --------------------------------------------------- */
      if (!areFiltersEqual(activeFilters, mappedFilters)) {
        setActiveFilters(mappedFilters);
      }

      /* ---------------------------------------------------
       4) Build last-5 history USING per-message filters
    --------------------------------------------------- */
      const nextMessages = [
        ...(Array.isArray(liveMessages) ? liveMessages : []),
        {
          type: 'user',
          text: safeText,
          filters: { ...mappedFilters },
          loading: false,
          animateTyping: false,
        },
      ];

      const historyPairs = extractLast5Pairs(mappedFilters, user, nextMessages);

      /* ---------------------------------------------------
       5) Build payload (BU already siteId here)
    --------------------------------------------------- */
      const payload = buildPayload(
        safeText,
        input,
        sessionId,
        userEmail,
        mappedFilters,
        user,
        historyPairs
      );

      const correlationId2 = generateCorrelationId();

      // Track latency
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

      // Log non-temp send event
      {
        const corr = generateCorrelationId();
        logUIEvent(
          `${corr} | ${userEmail} | FE | Non-Temp send message | inputbox`
        );
      }

      /* ---------------------------------------------------
       6) Send to DirectLine
    --------------------------------------------------- */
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
            selected_permissions: payloadFleets,
            message_id: tempBotId,
          },
        })
        .subscribe({});
    } catch (error) {
      console.error('Error sending normal message:', error);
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
    if (isBotStreamingRef) {
      isBotStreamingRef.current = false;
    }
    setIsQueryLocked(false);
    if (onTypingComplete) {
      onTypingComplete();
    }
  }, [onTypingComplete, isBotStreamingRef]);

  const shouldShowChatBox = useMemo(() => {
    return !isTemporary && (Boolean(currentSessionId) || Boolean(chatStarted));
  }, [isTemporary, currentSessionId, chatStarted]);

  /* ---------------- Render ---------------- */
  return (
    <div className="chat-area">
      <FilterSection
        activeFilters={activeFilters}
        chatStarted={chatStarted}
        isPreviewMode={isPreviewMode}
        isTemporary={isTemporary}
        isBotStreaming={isBotStreaming}
        previewUser={previewUser}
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
            tempFileUploadedRef.current = false;
            lastTempFileHashRef.current = null;
          } else {
            // Cancel any pending temp request
            if (tempDocAbortRef.current) {
              tempDocAbortRef.current.abort();
              tempDocAbortRef.current = null;
            }

            // Force unlock UI state
            setIsQueryLocked(false);

            // Backend cleanup
            await deleteTempDoc();

            // Reset temp session state
            tempChatHistoryRef.current = [];
            tempSessionIdRef.current = null;
            tempFileUploadedRef.current = false;
            lastTempFileHashRef.current = null;

            setCurrentSessionId(null);
            addMessageToSession('TEMP', null, null, { resetSession: true });

            setResetInputKey((prev) => prev + 1);
            setChatStarted(false);
          }
        }}
        setPayloadFleets={setPayloadFleets}
      />
      <div className="chat-body">
        {isTemporary ? (
          <>
            {(!liveMessages || liveMessages.length === 0) && !chatStarted ? (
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
                    isBotResponding={isQueryLocked}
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
                  isBotTyping={isQueryLocked}
                  isPreviewMode={isPreviewMode}
                  liveMessages={Array.isArray(liveMessages) ? liveMessages : []}
                  previewUser={previewUser}
                  onTypingDone={handleTypingDone}
                />
                <div className="input-wrapper">
                  <InputBox
                    allowFileOnly
                    deleteTempDocBeforeUpload={deleteTempDoc}
                    disableInput={disableInput}
                    isBotResponding={isQueryLocked}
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
                  isPreviewMode={isPreviewMode}
                  isTemporarySession={false}
                  liveMessages={Array.isArray(liveMessages) ? liveMessages : []}
                  previewUser={previewUser}
                  onTypingDone={handleTypingDone}
                />
                <div className="input-wrapper">
                  <InputBox
                    allowFileOnly={false}
                    allowedFileTypes={['png', 'jpg', 'jpeg']}
                    disableInput={disableInput}
                    isBotResponding={isQueryLocked}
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
                    isBotResponding={isQueryLocked}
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
            duration={toast.duration}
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
  previewUser: PropTypes.object,
  isPreviewMode: PropTypes.bool,
  isTemporary: PropTypes.bool,
  setIsTemporary: PropTypes.func,
  activeWriteSessionIdRef: PropTypes.shape({
    current: PropTypes.string,
  }),
  isBotStreaming: PropTypes.bool,
  isBotStreamingRef: PropTypes.shape({
    current: PropTypes.bool,
  }),
};
