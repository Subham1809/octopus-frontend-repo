// ChatBox.jsx
import PropTypes from 'prop-types';
import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from 'react';
import {
  AiOutlineLike,
  AiOutlineDislike,
  AiFillLike,
  AiFillDislike,
} from 'react-icons/ai';

import FeedbackModal from './FeedbackModal.jsx';
import TypingText from './TypingText.jsx';
import {
  logUIEvent,
  logUIError,
  generateCorrelationId,
} from '../../../../src/telemetry/index.js';
import UserImage from '../../../assets/alt-avatar.png';
import BotAvatar from '../../../assets/BotAvatar.png';
import { getUser, getValidAccessToken } from '../../../utils/auth.js';
import './ChatBox.css';

const CORRELATION_HEADER = 'x-correlation-id';
const FEEDBACK_API_PATH = '/api/chat/submit-feedback';
// ---------------- Utility ----------------

function getBubbleId(msg) {
  return (
    msg?.finalActivityId ||
    msg?.trueActivityId ||
    msg?.activityId ||
    msg?.id ||
    null
  );
}

// ---------------- Attachments ----------------
function isFileOrBlob(file) {
  return (
    (typeof File !== 'undefined' && file instanceof File) ||
    (typeof Blob !== 'undefined' && file instanceof Blob)
  );
}
function toDataUrl(mime, base64) {
  return `data:${mime || 'application/octet-stream'};base64,${base64}`;
}
function renderBase64Attachment(file) {
  const isImg = (file.mimeType || '').startsWith('image/');
  const href = toDataUrl(file.mimeType, file.base64);

  if (isImg) {
    return <img alt={file.name || 'image'} src={href} />;
  }

  return (
    <a
      download={file.name}
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {file.name || 'attachment'}
    </a>
  );
}

function renderBlobAttachment(file) {
  const url = URL.createObjectURL(file);
  const revokeLater = () => setTimeout(() => URL.revokeObjectURL(url), 0);

  const isImg = file.type?.startsWith('image/');
  return isImg ? (
    <img alt={file.name || 'Uploaded'} src={url} onLoad={revokeLater} />
  ) : (
    <a
      download={file.name}
      href={url}
      rel="noopener noreferrer"
      target="_blank"
      onClick={revokeLater}
    >
      {file.name || 'attachment'}
    </a>
  );
}

function renderAttachment(file) {
  if (!file) {
    return null;
  }

  // Detect if it's an image (base64 or Blob/File)
  const isImg =
    file.mimeType?.startsWith('image/') || file.type?.startsWith('image/');

  // Base64 images
  if (file.base64) {
    const href = toDataUrl(file.mimeType, file.base64);
    return isImg ? (
      <div className="user-image-preview">
        <img alt={file.name || 'image'} src={href} />
      </div>
    ) : (
      renderBase64Attachment(file)
    );
  }

  // Blob/File images
  if (isFileOrBlob(file)) {
    if (isImg) {
      const url = URL.createObjectURL(file);
      const revokeLater = () => setTimeout(() => URL.revokeObjectURL(url), 0);

      return (
        <div className="user-image-preview">
          <img alt={file.name || 'Uploaded'} src={url} onLoad={revokeLater} />
        </div>
      );
    }
    return renderBlobAttachment(file);
  }

  return <span>{file.name || 'attachment'}</span>;
}

// ---------------- UserMessage ----------------
function UserMessage({ msg, previewUser }) {
  // Load user avatar from localStorage
  const storedUser = getUser();
  let dynamicAvatar = UserImage;

  if (previewUser?.avatar) {
    dynamicAvatar = previewUser.avatar;
  } else if (storedUser?.avatar && storedUser.avatar.trim() !== '') {
    dynamicAvatar = storedUser.avatar;
  }

  return (
    <div className="message-row user">
      <img
        alt="User Avatar"
        className="avatar user-avatar"
        src={dynamicAvatar}
      />
      <div>
        <div className="message-bubble user-bubble">
          {msg.text && <div className="message-text">{msg.text}</div>}
          {msg.file && (
            <div className="message-file">{renderAttachment(msg.file)}</div>
          )}
        </div>
        <div className="message-time">{msg.time}</div>
      </div>
    </div>
  );
}

UserMessage.propTypes = {
  msg: PropTypes.object.isRequired,
  previewUser: PropTypes.object,
};

// ---------------- FeedbackBar ----------------
function FeedbackBar({ messageId, state, onFeedback, show, disabled }) {
  if (!show) {
    return null;
  }

  const isLiked = state[messageId] === 'like';
  const isDisliked = state[messageId] === 'dislike';

  return (
    <div className="feedback-icons">
      {isLiked ? (
        <AiFillLike
          className={`feedback-icon like filled animate-pop ${disabled ? 'disabled' : ''}`}
          key={`like-${messageId}-${state[messageId]}`}
          size={20}
          onClick={() => !disabled && onFeedback(messageId, 'like')}
        />
      ) : (
        <AiOutlineLike
          className={`feedback-icon like ${disabled ? 'disabled' : ''}`}
          key={`like-outline-${messageId}`}
          size={20}
          onClick={() => !disabled && onFeedback(messageId, 'like')}
        />
      )}

      {isDisliked ? (
        <AiFillDislike
          className={`feedback-icon dislike filled animate-pop ${disabled ? 'disabled' : ''}`}
          key={`dislike-${messageId}-${state[messageId]}`}
          size={20}
          onClick={() => !disabled && onFeedback(messageId, 'dislike')}
        />
      ) : (
        <AiOutlineDislike
          className={`feedback-icon dislike ${disabled ? 'disabled' : ''}`}
          key={`dislike-outline-${messageId}`}
          size={20}
          onClick={() => !disabled && onFeedback(messageId, 'dislike')}
        />
      )}
    </div>
  );
}

FeedbackBar.propTypes = {
  messageId: PropTypes.any.isRequired,
  state: PropTypes.object.isRequired,
  onFeedback: PropTypes.func.isRequired,
  show: PropTypes.bool.isRequired,
  disabled: PropTypes.bool,
};

function getSourceLabel(s) {
  const base = s.file_name || s.name || s.title || s.url;
  const pages = s.page_number;

  if (!Array.isArray(pages) || pages.length === 0) {
    return base;
  }

  const sorted = [...pages].sort((a, b) => a - b);

  if (sorted.length === 1) {
    return `${base} (Page ${sorted[0]})`;
  }

  return `${base} (Page ${sorted[0]}–${sorted.at(-1)})`;
}

// ---------------- BotMessage ----------------
function BotMessage({ msg, feedback, onFeedback, isMessageComplete }) {
  const showTyping = Boolean(msg.loading && msg.animateTyping);
  const [showExtras, setShowExtras] = useState(false);

  useEffect(() => {
    if (msg.loadedFromHistory) {
      setShowExtras(true);
    }
  }, [msg.loadedFromHistory]);

  // PATCH — feedback must use latest ID always
  const feedbackTargetId = useMemo(() => {
    const raw = getBubbleId(msg);
    return sanitizeMessageId(raw);
  }, [msg]);

  // use correlationId as the stable "completion" key
  const completionKey = msg.correlationId || feedbackTargetId;

  // FIX — remove inline IIFE (Sonar S2004)
  const feedbackDisabled = useMemo(() => {
    if (msg.isPreviewMode) {
      return true;
    }
    if (msg.isAdminView) {
      return true;
    }
    if (msg.loadedFromHistory) {
      return false;
    }
    return !isMessageComplete[completionKey];
  }, [msg, isMessageComplete, completionKey]);

  return (
    <div className="message-row bot">
      <img alt="Bot Avatar" className="avatar bot-avatar" src={BotAvatar} />
      <div>
        <div className="message-bubble bot-bubble">
          {showTyping ? (
            <TypingText forceThinking />
          ) : (
            <>
              <p className="bot-heading">I&apos;d be happy to assist you.</p>
              <p className="botsubheading">Here is the response</p>

              <TypingText
                loadedFromHistory={msg.loadedFromHistory}
                speed={10}
                text={msg.text}
                onComplete={() => {
                  setShowExtras(true);
                  if (typeof msg.onTypingDone === 'function') {
                    msg.onTypingDone();
                  }
                }}
              />

              {showExtras && (
                <>
                  {Array.isArray(msg.images) && msg.images.length > 0 && (
                    <div className="bot-images-section fade-in">
                      {msg.images.map((img) => (
                        <img alt="" className="bot-image" key={img} src={img} />
                      ))}
                    </div>
                  )}

                  {Array.isArray(msg.sources) && msg.sources.length > 0 && (
                    <>
                      <p className="source-title">Sources:</p>
                      <ul className="source-list fade-in">
                        {msg.sources.map((s) => {
                          const sourceKey =
                            s.id ||
                            s.source_id ||
                            s.url ||
                            `${s.file_name || s.name || s.title}-${JSON.stringify(
                              s.page_number || []
                            )}`;

                          return (
                            <li key={sourceKey}>
                              <a
                                href={buildPdfUrl(s)}
                                rel="noopener noreferrer"
                                target="_blank"
                              >
                                {getSourceLabel(s)}
                              </a>
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  )}

                  {Array.isArray(msg.followups) && msg.followups.length > 0 && (
                    <>
                      <p className="follow-up-title fade-in">
                        Follow-up Questions:
                      </p>
                      <ul className="follow-up-list fade-in">
                        {msg.followups.map((q) => (
                          <li key={q}>{q}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </>
              )}

              {!msg.isTemporarySession && (
                <div className="feedback-inside-bubble">
                  <FeedbackBar
                    disabled={feedbackDisabled}
                    messageId={feedbackTargetId}
                    show={!msg.loading}
                    state={feedback}
                    onFeedback={onFeedback}
                  />
                </div>
              )}
            </>
          )}
        </div>

        <div className="feedback-container">
          <div className="message-time">{msg.time}</div>
        </div>
      </div>
    </div>
  );
}

BotMessage.propTypes = {
  msg: PropTypes.object.isRequired,
  feedback: PropTypes.object.isRequired,
  onFeedback: PropTypes.func.isRequired,
  isMessageComplete: PropTypes.object.isRequired,
};

function buildPdfUrl(s) {
  const url = s.web_url || s.url || s.href;
  if (!url) {
    return '';
  }

  const page =
    Array.isArray(s.page_number) && s.page_number.length > 0
      ? s.page_number[0]
      : null;

  if (!page) {
    return url;
  }

  // Strip any existing hash fragment
  const [base] = url.split('#');

  // Add page as BOTH query param and hash – improves reliability with SharePoint viewer
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}page=${page}#page=${page}`;
}

// Utility — sanitize old session IDs
function sanitizeMessageId(id) {
  return (id || '').replace(/__bot$/, '');
}

// ---------------- Main ChatBox ----------------
export default function ChatBox({
  liveMessages = [],
  isBotTyping,
  isTemporarySession,
  currentSessionId,
  onTypingDone,
  previewUser,
  isPreviewMode,
}) {
  const [feedback, setFeedback] = useState({});
  const [showModal, setShowModal] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState(null);
  const containerRef = useRef(null);
  const [showThinking, setShowThinking] = useState(false);
  const [isMessageComplete, setIsMessageComplete] = useState({});

  //   PATCH — hydrate feedback with getBubbleId
  useEffect(() => {
    const initial = {};

    for (const msg of liveMessages) {
      if (msg.type !== 'bot') {
        continue;
      }
      if (!msg.thumbFeedback) {
        continue;
      }

      const actId = getBubbleId(msg); //   PATCH
      if (!actId) {
        continue;
      }

      let feedbackValue = null;
      if (msg.thumbFeedback === 'Like') {
        feedbackValue = 'like';
      } else if (msg.thumbFeedback === 'Dislike') {
        feedbackValue = 'dislike';
      }
      initial[actId] = feedbackValue;
    }

    setFeedback((prev) => ({ ...prev, ...initial }));
  }, [liveMessages]);

  // Auto-scroll
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTo({
        top: containerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [liveMessages, isBotTyping]);

  useEffect(() => {
    const lastMsg = liveMessages.at(-1);
    setShowThinking(lastMsg?.type === 'user' && isBotTyping);
  }, [liveMessages, isBotTyping]);

  //   PATCH — use final DirectLine ID
  const handleFeedback = useCallback(
    async (msgActivityId, type) => {
      if (isTemporarySession) {
        return;
      }

      const finalMessageId = sanitizeMessageId(msgActivityId);

      const userData = JSON.parse(localStorage.getItem('user') || '{}');
      const baseUrl = process.env.REACT_APP_API_BASE_URL;
      const backendToken = await getValidAccessToken();

      if (!backendToken || !baseUrl || !finalMessageId) {
        return;
      }

      if (type === 'like') {
        let correlationId = generateCorrelationId();
        const email = userData?.username || userData?.email;

        logUIEvent(
          `${correlationId} | ${email} | FE | submit feedback | ${FEEDBACK_API_PATH}`
        );

        try {
          const res = await fetch(`${baseUrl}${FEEDBACK_API_PATH}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${backendToken}`,
              'Content-Type': 'application/json',
              [CORRELATION_HEADER]: correlationId,
            },
            body: JSON.stringify({
              messageId: finalMessageId,
              feedback: 'Like',
              feedbackText: '',
            }),
          });

          correlationId = res.headers.get(CORRELATION_HEADER) || correlationId;

          logUIEvent(
            `${correlationId} | ${email} | FE | submit feedback success | ${FEEDBACK_API_PATH}`
          );

          if (res.ok) {
            setFeedback((prev) => ({
              ...prev,
              [finalMessageId]: prev[finalMessageId] === 'like' ? null : 'like',
            }));
          }
        } catch (error) {
          logUIError(
            `${correlationId} | ${email} | FE | submit feedback error | ${FEEDBACK_API_PATH} | Error: ${error.message}`
          );
        }
        return;
      }

      setSelectedMsgId(finalMessageId);
      setShowModal(true);
    },
    [isTemporarySession]
  );

  //   PATCH — same for dislike + comment
  const handleSubmitFeedback = useCallback(
    async (commentText = '') => {
      if (isTemporarySession) {
        return;
      }

      const finalMessageId = sanitizeMessageId(selectedMsgId);

      const userData = JSON.parse(localStorage.getItem('user') || '{}');
      const baseUrl = process.env.REACT_APP_API_BASE_URL;
      const backendToken = await getValidAccessToken();

      if (!backendToken || !baseUrl || !finalMessageId) {
        return;
      }

      let correlationId = generateCorrelationId();
      const email = userData?.username || userData?.email;

      logUIEvent(
        `${correlationId} | ${email} | FE | submit feedback | ${FEEDBACK_API_PATH}`
      );

      try {
        const res = await fetch(`${baseUrl}${FEEDBACK_API_PATH}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${backendToken}`,
            'Content-Type': 'application/json',
            [CORRELATION_HEADER]: correlationId,
          },
          body: JSON.stringify({
            messageId: finalMessageId,
            feedback: 'Dislike',
            feedbackText: commentText || '',
          }),
        });

        correlationId = res.headers.get(CORRELATION_HEADER) || correlationId;

        logUIEvent(
          `${correlationId} | ${email} | FE | submit feedback success | ${FEEDBACK_API_PATH}`
        );

        if (res.ok) {
          setFeedback((prev) => ({
            ...prev,
            [finalMessageId]: 'dislike',
          }));
        }
      } catch (error) {
        logUIError(
          `${correlationId} | ${email} | FE | submit feedback error | ${FEEDBACK_API_PATH} | Error: ${error.message}`
        );
      }

      setShowModal(false);
    },
    [selectedMsgId, isTemporarySession]
  );

  return (
    <>
      <div className="chat-box" ref={containerRef}>
        {liveMessages.map((msg) => {
          //  HARD GUARD: TEMP chat must never render non-TEMP messages
          if (msg.sessionId && msg.sessionId !== currentSessionId) {
            return null;
          }
          const key =
            msg.correlationId ||
            msg.trueActivityId ||
            msg.activityId ||
            msg.id ||
            getBubbleId(msg);

          if (msg.type === 'user') {
            return (
              <UserMessage key={key} msg={msg} previewUser={previewUser} />
            );
          }

          return (
            <BotMessage
              feedback={feedback}
              isMessageComplete={isMessageComplete}
              key={key}
              msg={{
                ...msg,
                isTemporarySession,
                isPreviewMode,
                onTypingDone: () => {
                  const completionKey = msg.correlationId || getBubbleId(msg);
                  if (completionKey) {
                    setIsMessageComplete((prev) => ({
                      ...prev,
                      [completionKey]: true,
                    }));
                  }

                  if (typeof onTypingDone === 'function') {
                    onTypingDone();
                  }
                },
              }}
              onFeedback={handleFeedback}
            />
          );
        })}

        {showThinking && (
          <div className="message-row bot">
            <img
              alt="Bot Avatar"
              className="avatar bot-avatar"
              src={BotAvatar}
            />
            <div>
              <div className="message-bubble bot-bubble">
                <TypingText forceThinking />
              </div>
            </div>
          </div>
        )}
      </div>

      <FeedbackModal
        show={showModal}
        onClose={() => setShowModal(false)}
        onSubmit={(commentText) => handleSubmitFeedback(commentText)}
      />
    </>
  );
}

ChatBox.propTypes = {
  liveMessages: PropTypes.array.isRequired,
  isBotTyping: PropTypes.bool,
  isTemporarySession: PropTypes.bool,
  currentSessionId: PropTypes.string,
  onTypingDone: PropTypes.func,
  previewUser: PropTypes.object,
  isPreviewMode: PropTypes.bool,
};
