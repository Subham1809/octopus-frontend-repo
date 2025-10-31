// ChatBox.jsx

import PropTypes from 'prop-types';
import React, { useEffect, useRef, useState } from 'react';
import { AiOutlineLike, AiOutlineDislike } from 'react-icons/ai';

import FeedbackModal from './FeedbackModal.jsx';
import BotAvatar from '../../../assets/BotAvatar.png';
import UserImage from '../../../assets/UserImage.png';
import './ChatBox.css';

// --- Helper functions (moved to outer scope for unicorn/consistent-function-scoping) ---

const getUserData = () => {
  const userData = JSON.parse(localStorage.getItem('user') || '{}');
  const { username, backendToken } = userData;
  const baseUrl = process.env.REACT_APP_API_BASE_URL;

  if (!username || !backendToken || !baseUrl) {
    return null;
  }

  return { username, backendToken, baseUrl };
};

const formatSessionMessages = (sessionData = []) =>
  sessionData.flatMap((item) => {
    const userMsg = {
      id: `${item.MESSAGE_ID}-user`,
      type: 'user',
      text: item.QUERY_TEXT,
      time: `${item.QUERY_DATE} ${item.QUERY_TIME}`,
    };

    // ✅ Extracted nested ternary into an independent statement
    let images = [];
    if (Array.isArray(item.IMAGES)) {
      images = item.IMAGES;
    } else if (item.IMAGES) {
      images = [item.IMAGES];
    }

    const botMsg = {
      id: `${item.MESSAGE_ID}-bot`,
      type: 'bot',
      text: item.BOT_RESPONSE,
      sources: item.SOURCES || [],
      followups: item.FOLLOW_UPS || [],
      images,
      time: item.QUERY_TIME,
    };

    return [userMsg, botMsg];
  });

// --- Main Component ---

export default function ChatBox({ currentSessionId }) {
  const [messages, setMessages] = useState([]);
  const [feedback, setFeedback] = useState({});
  const [showModal, setShowModal] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState(null);
  const containerRef = useRef(null);

  // Fetch chat history when session changes
  useEffect(() => {
    if (!currentSessionId) {
      return;
    }

    const fetchChatHistory = async () => {
      const creds = getUserData();
      if (!creds) {
        // eslint-disable-next-line no-console
        console.warn(
          'Missing token, username, or base URL in localStorage/env'
        );
        return;
      }

      const { username, backendToken, baseUrl } = creds;

      try {
        const res = await fetch(`${baseUrl}/api/chat/${username}/view-chat`, {
          headers: {
            Authorization: `Bearer ${backendToken}`,
            'Content-Type': 'application/json',
          },
        });

        if (!res.ok) {
          throw new Error(`Failed to fetch chat history: ${res.status}`);
        }

        const data = await res.json();
        const sessionData = data?.sessions?.[currentSessionId] || [];
        setMessages(formatSessionMessages(sessionData));
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('Error fetching chat history:', error);
      }
    };

    fetchChatHistory();
  }, [currentSessionId]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTo({
        top: containerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages]);

  // Handle like/dislike feedback
  const handleFeedback = (msgId, type) => {
    if (type === 'like') {
      setFeedback((prev) => ({
        ...prev,
        [msgId]: prev[msgId] === 'like' ? null : 'like',
      }));
    } else {
      setSelectedMsgId(msgId);
      setShowModal(true);
    }
  };

  // Submit feedback (simulate API)
  const handleSubmitFeedback = async (_remark) => {
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setFeedback((prev) => ({ ...prev, [selectedMsgId]: 'dislike' }));
      setShowModal(false);
    } catch {
      // eslint-disable-next-line no-alert
      alert('Failed to submit feedback. Please try again.');
    }
  };

  return (
    <>
      <div className="chat-box" ref={containerRef}>
        {messages.map((msg) =>
          msg.type === 'user' ? (
            <div className="message-row user" key={msg.id}>
              <img
                alt="User Avatar"
                className="avatar user-avatar"
                src={UserImage}
              />
              <div>
                <div className="message-bubble user-bubble">
                  <div className="message-text">{msg.text}</div>
                </div>
                <div className="message-time">{msg.time}</div>
              </div>
            </div>
          ) : (
            <div className="message-row bot" key={msg.id}>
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
                    <p>Here is the response:</p>
                    <p>{msg.text}</p>

                    {msg.sources?.length > 0 && (
                      <div className="source">
                        <p>Source:</p>
                        <ul>
                          {msg.sources.map((src) => (
                            <li key={src.url || src.name}>
                              <a
                                href={src.url}
                                rel="noopener noreferrer"
                                target="_blank"
                              >
                                {src.name || src.url}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {msg.followups?.length > 0 && (
                      <>
                        <p className="follow-up-title">
                          Recommended Follow-ups:
                        </p>
                        <ol>
                          {msg.followups.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ol>
                      </>
                    )}

                    {msg.images?.length > 0 && (
                      <div className="bot-images">
                        {msg.images.map((imgUrl) => (
                          <img
                            alt={`ChatImage-${imgUrl}`}
                            key={imgUrl}
                            src={imgUrl}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bubble-footer">
                    <div className="feedback-icons">
                      <AiOutlineLike
                        className={`icon ${
                          feedback[msg.id] === 'like' ? 'active-like' : ''
                        }`}
                        onClick={() => handleFeedback(msg.id, 'like')}
                        size={18}
                      />
                      <AiOutlineDislike
                        className={`icon ${
                          feedback[msg.id] === 'dislike' ? 'active-dislike' : ''
                        }`}
                        onClick={() => handleFeedback(msg.id, 'dislike')}
                        size={18}
                      />
                    </div>
                  </div>
                </div>
                <div className="message-time outside-time">{msg.time}</div>
              </div>
            </div>
          )
        )}
      </div>

      <FeedbackModal
        onClose={() => setShowModal(false)}
        onSubmit={handleSubmitFeedback}
        show={showModal}
      />
    </>
  );
}

ChatBox.propTypes = {
  currentSessionId: PropTypes.string,
};
