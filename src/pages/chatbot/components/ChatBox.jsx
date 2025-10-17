// External dependencies
import PropTypes from 'prop-types';
import React, { useEffect, useRef, useState } from 'react';
import { AiOutlineLike, AiOutlineDislike } from 'react-icons/ai';

// Assets
import FeedbackModal from './FeedbackModal.jsx';
import BotAvatar from '../../../assets/BotAvatar.png';
import UserImage from '../../../assets/UserImage.png';

// Local components

// CSS
import './ChatBox.css';

export default function ChatBox({ messages }) {
  const [feedback, setFeedback] = useState({});
  const [showModal, setShowModal] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState(null);
  const containerRef = useRef(null);

  const handleFeedback = (msgId, type) => {
    if (type === 'like') {
      setFeedback((prev) => ({
        ...prev,
        [msgId]: prev[msgId] === 'like' ? null : 'like',
      }));
      return;
    }
    if (type === 'dislike') {
      setSelectedMsgId(msgId);
      setShowModal(true);
    }
  };

  const handleSubmitFeedback = async (remark) => {
    try {
      // eslint-disable-next-line no-alert
      alert(`Submitting feedback for message ${selectedMsgId}: ${remark}`);

      await new Promise((resolve) => setTimeout(resolve, 500));

      setFeedback((prev) => ({
        ...prev,
        [selectedMsgId]: 'dislike',
      }));

      setShowModal(false);
    } catch {
      // eslint-disable-next-line no-alert
      alert('Failed to submit feedback. Please try again.');
    }
  };

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTo({
        top: containerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages]);

  return (
    <>
      <div className="chat-box" ref={containerRef}>
        {messages.map((msg, idx) => {
          if (msg.type === 'user') {
            return (
              <div className="message-row user" key={`user-${idx}`}>
                <img
                  alt="User Avatar"
                  className="avatar user-avatar"
                  src={UserImage}
                />
                <div>
                  <div className="message-bubble user-bubble">
                    {msg.text && <div className="message-text">{msg.text}</div>}
                    {msg.file && (
                      <div className="message-file">
                        {msg.file.type?.startsWith('image/') ? (
                          <img
                            alt="Uploaded"
                            src={URL.createObjectURL(msg.file)}
                          />
                        ) : (
                          <a
                            download={msg.file.name}
                            href={URL.createObjectURL(msg.file)}
                            rel="noopener noreferrer"
                            target="_blank"
                          >
                            {msg.file.name}
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="message-time">{msg.time}</div>
                </div>
              </div>
            );
          }

          const key = msg.id ?? `bot-${idx}`;
          return (
            <div className="message-row bot" key={key}>
              <img
                alt="Bot Avatar"
                className="avatar bot-avatar"
                src={BotAvatar}
              />
              <div>
                <div className="message-bubble bot-bubble">
                  <div className="message-text">
                    <p className="bot-heading">
                      I&apos;d be happy to assist you.
                    </p>
                    <p>Here is the response</p>
                    <p>{msg.text}</p>

                    {msg.source && (
                      <p className="source">
                        Source:{' '}
                        {msg.source.startsWith('http') ? (
                          <a
                            href={msg.source}
                            rel="noopener noreferrer"
                            target="_blank"
                          >
                            {msg.source}
                          </a>
                        ) : (
                          <span>{msg.source}</span>
                        )}
                      </p>
                    )}

                    {msg.followups && msg.followups.length > 0 && (
                      <>
                        <p className="follow-up-title">
                          Recommended Follow-ups:
                        </p>
                        <ul>
                          {msg.followups.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>

                  <div className="bubble-footer">
                    <div className="feedback-icons">
                      <AiOutlineLike
                        className={`icon ${feedback[key] === 'like' ? 'active-like' : ''}`}
                        size={18}
                        onClick={() => handleFeedback(key, 'like')}
                      />
                      <AiOutlineDislike
                        className={`icon ${feedback[key] === 'dislike' ? 'active-dislike' : ''}`}
                        size={18}
                        onClick={() => handleFeedback(key, 'dislike')}
                      />
                    </div>
                  </div>
                </div>
                <div className="message-time outside-time">{msg.time}</div>
              </div>
            </div>
          );
        })}
      </div>

      <FeedbackModal
        show={showModal}
        onClose={() => setShowModal(false)}
        onSubmit={handleSubmitFeedback}
      />
    </>
  );
}

ChatBox.propTypes = {
  messages: PropTypes.arrayOf(
    PropTypes.shape({
      type: PropTypes.string.isRequired,
      text: PropTypes.string,
      file: PropTypes.object,
      time: PropTypes.string,
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      source: PropTypes.string,
      followups: PropTypes.arrayOf(PropTypes.string),
    })
  ).isRequired,
};
