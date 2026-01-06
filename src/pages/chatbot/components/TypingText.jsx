import PropTypes from 'prop-types';
import React, { useEffect, useRef, useState } from 'react';

import './ChatBox.css';

export default function TypingText({
  text = '',
  speed = 20,
  onComplete,
  loadedFromHistory = false,
  onTypingStart,
  animate = false,
  forceThinking = false,
}) {
  const [displayedText, setDisplayedText] = useState('');
  const prevTextRef = useRef(''); // stores previous stable text
  const intervalRef = useRef(null);
  const completeOnce = useRef(false);
  const renderCountRef = useRef(0);
  const fullTextRef = useRef('');

  const [thinkingText, setThinkingText] = useState('');

  renderCountRef.current += 1;

  /* ---------------- Helpers ---------------- */
  const clearTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const fireComplete = () => {
    if (!completeOnce.current && typeof onComplete === 'function') {
      completeOnce.current = true;
      onComplete();
    }
  };

  const instantShow = (full) => {
    clearTimer();
    prevTextRef.current = full;
    setDisplayedText(full);
    fireComplete();
  };

  const startTyping = (to, from = 0) => {
    clearTimer();

    if (typeof onTypingStart === 'function') {
      onTypingStart();
    }

    completeOnce.current = false;
    let index = from;

    intervalRef.current = setInterval(() => {
      const next = Math.min(index + 1, to.length);

      setDisplayedText(to.slice(0, next));
      index = next;

      if (index >= to.length) {
        clearTimer();
        prevTextRef.current = to;
        fireComplete();
      }
    }, speed);
  };

  /* ---------------- HISTORY MODE ---------------- */
  useEffect(() => {
    if (loadedFromHistory) {
      instantShow(text);
    }
  }, [loadedFromHistory, text]);

  /* ---------------- LIVE STREAMING MODE ---------------- */
  useEffect(() => {
    if (loadedFromHistory) {
      return;
    }

    if (!text?.trim()) {
      return;
    }

    const prev = prevTextRef.current;
    const curr = text;

    // HARD GUARD:
    // Once we've completed typing once, never animate again.
    // Just keep UI in sync and bail out.
    if (completeOnce.current) {
      return;
    }

    // 1) Exact same text → DO NOTHING (likely image follow-up)
    // Prevents animation restart when only images update
    if (curr.trim() === prev.trim()) {
      return; // <-- critical
    }

    // 2) First chunk → animate from start
    if (animate && prev === '') {
      startTyping(curr, 0);
      return;
    }

    // 3) Expanded chunk (more chars) → animate only the delta
    if (curr.length > prev.length) {
      startTyping(curr, prev.length);
      return;
    }

    // 4) Any other change (shorter / different) → show instantly
    instantShow(curr);
  }, [text, animate, speed, loadedFromHistory]);

  /* ---------------- CLEANUP ---------------- */
  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, []);

  // Thinking animation (only when no text is being streamed yet)
  useEffect(() => {
    let timeouts = [];

    // const noText =
    //   text === undefined ||
    //   text === null ||
    //   (typeof text === 'string' && text.trim() === '');

    const shouldThink = forceThinking && (!text || text.trim() === '');

    if (shouldThink) {
      setDisplayedText('');

      setThinkingText('Retrieving');

      timeouts = [
        setTimeout(() => setThinkingText('Retrieving'), 200),
        setTimeout(() => setThinkingText('Evaluating'), 5200),
        setTimeout(() => setThinkingText('Generating'), 9200),
      ];
    } else {
      // 🔥 HARD STOP thinking as soon as text appears
      setThinkingText(null);
    }

    return () => {
      for (const t of timeouts) {
        clearTimeout(t);
      }
    };
  }, [text, forceThinking]);

  useEffect(() => {
    if (typeof text === 'string') {
      fullTextRef.current = text;
    }
  }, [text]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      // If tab is hidden, instantly finish typing
      if (
        document.hidden &&
        fullTextRef.current &&
        displayedText !== fullTextRef.current &&
        !completeOnce.current
      ) {
        instantShow(fullTextRef.current);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [displayedText]);

  return (
    <div className="typing-animated-wrapper">
      {/* <div className="message-text">{displayedText}</div> */}
      <div className="message-text">
        {thinkingText ? (
          <div className="thinking-wrapper">
            <div className="galaxy-bg" />
            <div className="thinking-content">
              <div className="loader-spinner" />
              <span className="thinking-text" key={thinkingText}>
                {thinkingText}
              </span>
            </div>
          </div>
        ) : (
          displayedText
        )}
      </div>
    </div>
  );
}

TypingText.propTypes = {
  text: PropTypes.string.isRequired,
  speed: PropTypes.number,
  onComplete: PropTypes.func,
  loadedFromHistory: PropTypes.bool,
  onTypingStart: PropTypes.func,
  animate: PropTypes.bool,
  forceThinking: PropTypes.bool,
};
