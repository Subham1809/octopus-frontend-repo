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
import BotAvatar from '../../../assets/BotAvatar.png';
import UserImage from '../../../assets/UserImage.png';
import './ChatBox.css';

// ---------------- Utility ----------------
// eslint-disable-next-line no-unused-vars
function stripMessageSuffix(id) {
  if (typeof id !== 'string') {
    return id;
  }
  return id.replace(/__(bot|user)$/i, '');
}

// Always return BOT activity.id, never channelData.message_id
function getActivityId(msg) {
  if (!msg) {
    return null;
  }

  if (msg.activityId && typeof msg.activityId === 'string') {
    return msg.activityId;
  }

  if (msg.id && typeof msg.id === 'string') {
    return msg.id.replace(/__bot$/i, '');
  }

  return null;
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
    return <img src={href} alt={file.name || 'image'} />;
  }

  return (
    <a
      download={file.name}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {file.name || 'attachment'}
    </a>
  );
}

function renderBlobAttachment(file) {
  const url = URL.createObjectURL(file);
  const revokeLater = () => {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  const isImg = file.type?.startsWith('image/');

  if (isImg) {
    return <img src={url} alt={file.name || 'Uploaded'} onLoad={revokeLater} />;
  }

  return (
    <a
      download={file.name}
      href={url}
      onClick={revokeLater}
      target="_blank"
      rel="noopener noreferrer"
    >
      {file.name || 'attachment'}
    </a>
  );
}
function renderAttachment(file) {
  if (!file) {
    return null;
  }
  if (file.base64) {
    return renderBase64Attachment(file);
  }
  if (isFileOrBlob(file)) {
    return renderBlobAttachment(file);
  }
  return <span>{file.name || 'attachment'}</span>;
}

// ---------------- UserMessage ----------------
function UserMessage({ msg }) {
  return (
    <div className="message-row user">
      <img src={UserImage} alt="User Avatar" className="avatar user-avatar" />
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
  msg: PropTypes.shape({
    text: PropTypes.string,
    file: PropTypes.any,
    time: PropTypes.string,
  }).isRequired,
};

// ---------------- FeedbackBar ----------------
function FeedbackBar({ messageId, state, onFeedback, show }) {
  if (show === false) {
    return null;
  }

  const isLiked = state[messageId] === 'like';
  const isDisliked = state[messageId] === 'dislike';

  return (
    <div className="feedback-icons">
      {isLiked ? (
        <AiFillLike
          size={20}
          onClick={() => onFeedback(messageId, 'like')}
          className="feedback-icon like filled animate-pop"
          title="Like this response"
        />
      ) : (
        <AiOutlineLike
          size={20}
          onClick={() => onFeedback(messageId, 'like')}
          className="feedback-icon like"
          title="Like this response"
        />
      )}

      {isDisliked ? (
        <AiFillDislike
          size={20}
          onClick={() => onFeedback(messageId, 'dislike')}
          className="feedback-icon dislike filled animate-pop"
          title="Dislike this response"
        />
      ) : (
        <AiOutlineDislike
          size={20}
          onClick={() => onFeedback(messageId, 'dislike')}
          className="feedback-icon dislike"
          title="Dislike this response"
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
};

// ---------------- BotMessage ----------------
function BotMessage({ msg, feedback, onFeedback }) {
  const showTyping = msg.loading && msg.animateTyping;
  const [showExtras, setShowExtras] = useState(false);

  useEffect(() => {
    if (msg.loadedFromHistory) {
      setShowExtras(true); // <-- Show citations/images immediately
    }
  }, [msg.loadedFromHistory]);

  const feedbackTargetId = useMemo(() => getActivityId(msg), [msg]);

  return (
    <div className="message-row bot">
      <img src={BotAvatar} alt="Bot Avatar" className="avatar bot-avatar" />
      <div>
        <div className="message-bubble bot-bubble">
          {showTyping ? (
            <div className="typing-dots">
              <span />
              <span />
              <span />
            </div>
          ) : (
            <>
              <p className="bot-heading">I&apos;d be happy to assist you.</p>
              <p className="botsubheading">Here is the response</p>

              <TypingText
                text={msg.text}
                speed={20}
                onComplete={() => setShowExtras(true)}
                loadedFromHistory={msg.loadedFromHistory}
              />

              {showExtras && (
                <>
                  {Array.isArray(msg.sources) && msg.sources.length > 0 && (
                    <>
                      <p className="source-title">Sources:</p>
                      <ul className="source-list fade-in">
                        {msg.sources.map((s, index) => (
                          <li key={index}>
                            <a
                              href={s.web_url || s.url || s.href}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {s.file_name
                                ? `${s.file_name}${
                                    s.page_number
                                      ? ` (Pages ${s.page_number.join(', ')})`
                                      : ''
                                  }`
                                : s.name || s.title || s.url}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}

                  {Array.isArray(msg.followups) && msg.followups.length > 0 && (
                    <>
                      <p className="follow-up-title fade-in">
                        Follow-up Questions:
                      </p>
                      <ul className="follow-up-list fade-in">
                        {msg.followups.map((q, index) => (
                          <li key={index}>{q}</li>
                        ))}
                      </ul>
                    </>
                  )}

                  {Array.isArray(msg.images) && msg.images.length > 0 && (
                    <div className="bot-images-section fade-in">
                      {msg.images.map((img, index) => (
                        <img
                          key={index}
                          src={img}
                          className="bot-image"
                          alt=""
                        />
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* ⭐ FEEDBACK INSIDE BUBBLE ⭐ */}
              {!msg.isTemporarySession && (
                <div className="feedback-inside-bubble">
                  <FeedbackBar
                    messageId={feedbackTargetId}
                    state={feedback}
                    onFeedback={onFeedback}
                    show={!msg.loading}
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* ⭐ OUTSIDE CONTAINER NOW ONLY SHOWS TIME ⭐ */}
        <div className="feedback-container">
          <div className="message-time">{msg.time}</div>
        </div>
      </div>
    </div>
  );
}

BotMessage.propTypes = {
  msg: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    activityId: PropTypes.string,
    message_id: PropTypes.string,
    type: PropTypes.string,
    text: PropTypes.string,
    images: PropTypes.array,
    sources: PropTypes.array,
    followups: PropTypes.array,
    time: PropTypes.string,
    animateTyping: PropTypes.bool,
    loading: PropTypes.bool,
    isTemporarySession: PropTypes.bool,
    loadedFromHistory: PropTypes.bool,
  }).isRequired,
  feedback: PropTypes.object.isRequired,
  onFeedback: PropTypes.func.isRequired,
};

// ---------------- Main ChatBox ----------------
export default function ChatBox({
  liveMessages = [],
  isBotTyping,
  isTemporarySession,
}) {
  const [feedback, setFeedback] = useState({});
  const [showModal, setShowModal] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState(null);
  const containerRef = useRef(null);
  const [showThinking, setShowThinking] = useState(false);

  //   NEW — Hydrate initial feedback state from backend history
  useEffect(() => {
    const initial = {};

    for (const msg of liveMessages) {
      if (msg.type !== 'bot') {
        continue;
      }

      if (!msg.thumbFeedback) {
        continue;
      }

      const actId = getActivityId(msg);
      if (!actId) {
        continue;
      }

      initial[actId] =
        msg.thumbFeedback === 'Like'
          ? 'like'
          : msg.thumbFeedback === 'Dislike'
            ? 'dislike'
            : null;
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

    if (lastMsg?.type === 'user' && isBotTyping) {
      setShowThinking(true);
    } else {
      setShowThinking(false);
    }
  }, [liveMessages, isBotTyping]);

  // Feedback handling unchanged (logic-wise)
  const handleFeedback = useCallback(
    async (msgActivityId, type) => {
      if (isTemporarySession) {
        return;
      }

      const rawMessageId = msgActivityId;
      const finalMessageId = rawMessageId
        ? rawMessageId.replace(/__bot$/i, '')
        : null;

      const userData = JSON.parse(localStorage.getItem('user') || '{}');
      const { backendToken } = userData;
      const baseUrl = process.env.REACT_APP_API_BASE_URL;

      if (!backendToken || !baseUrl || !finalMessageId) {
        return;
      }

      if (type === 'like') {
        try {
          await fetch(`${baseUrl}/api/chat/submit-feedback`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${backendToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messageId: finalMessageId,
              feedback: 'Like',
              feedbackText: '',
            }),
          });

          setFeedback((prev) => ({
            ...prev,
            [finalMessageId]: prev[finalMessageId] === 'like' ? null : 'like',
          }));
        } catch {
          // Optionally handle feedback API error
        }
        return;
      }

      setSelectedMsgId(finalMessageId);
      setShowModal(true);
    },
    [isTemporarySession]
  );

  const handleSubmitFeedback = useCallback(
    async (commentText = '') => {
      if (isTemporarySession) {
        return;
      }

      const rawDislikeId = selectedMsgId;
      const finalMessageId = rawDislikeId
        ? rawDislikeId.replace(/__bot$/i, '')
        : null;

      const userData = JSON.parse(localStorage.getItem('user') || '{}');
      const { backendToken } = userData;
      const baseUrl = process.env.REACT_APP_API_BASE_URL;

      if (!backendToken || !baseUrl || !finalMessageId) {
        return;
      }

      try {
        await fetch(`${baseUrl}/api/chat/submit-feedback`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${backendToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messageId: finalMessageId,
            feedback: 'Dislike',
            feedbackText: commentText || '',
          }),
        });

        setFeedback((prev) => ({ ...prev, [finalMessageId]: 'dislike' }));
      } catch {
        // Optionally handle feedback API error
      }

      setShowModal(false);
    },
    [selectedMsgId, isTemporarySession]
  );

  return (
    <>
      <div className="chat-box" ref={containerRef}>
        {liveMessages.map((msg, index) => {
          const key =
            msg.channelMessageId ||
            msg.activityId ||
            msg.id ||
            `${msg.type}-${index}`;

          if (msg.type === 'user') {
            return <UserMessage key={key} msg={msg} />;
          }

          return (
            <BotMessage
              key={key}
              msg={{ ...msg, isTemporarySession }}
              feedback={feedback}
              onFeedback={handleFeedback}
              isActiveSession
            />
          );
        })}

        {showThinking && (
          <div className="message-row bot">
            <img
              src={BotAvatar}
              alt="Bot Avatar"
              className="avatar bot-avatar"
            />
            <div>
              <div className="message-bubble bot-bubble">
                <div className="typing-dots">
                  <span />
                  <span />
                  <span />
                </div>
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
};
