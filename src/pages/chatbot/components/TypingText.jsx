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
}) {
  const [displayedText, setDisplayedText] = useState('');
  const prevTextRef = useRef(''); // stores previous stable text
  const intervalRef = useRef(null);
  const completeOnce = useRef(false);
  const renderCountRef = useRef(0);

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

  const startTyping = (from = 0, to) => {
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

    if (!text || !text.trim()) {
      return;
    }

    const prev = prevTextRef.current;
    const curr = text;

    // 🔒 HARD GUARD:
    // Once we've completed typing once, never animate again.
    // Just keep UI in sync and bail out.
    if (completeOnce.current) {
      // const sameText = curr.trim() === prev.trim();

      // if (sameText) {
      //   logTT('LIVE_EFFECT → already complete, no-op (same text)', {});
      // } else {
      //   logTT('LIVE_EFFECT → already complete, sync only via instantShow', {});
      //   instantShow(curr);
      // }

      return;
    }

    // 1) Exact same text → DO NOTHING (likely image follow-up)
    // Prevents animation restart when only images update
    if (curr.trim() === prev.trim()) {
      // logTT('BRANCH_SAME_TEXT → NOOP (ignoring image-only follow-up)', {
      //   prev,
      //   curr,
      // });
      return; // <-- critical
    }

    // 2) First chunk → animate from start
    if (animate && prev === '') {
      // logTT('BRANCH_FIRST_CHUNK → startTyping(0, curr)', {});
      startTyping(0, curr);
      return;
    }

    // 3) Expanded chunk (more chars) → animate only the delta
    if (curr.length > prev.length) {
      // logTT('BRANCH_EXPANDED_CHUNK → startTyping(prev.length, curr)', {});
      startTyping(prev.length, curr);
      return;
    }

    // 4) Any other change (shorter / different) → show instantly
    // logTT('BRANCH_OTHER_CHANGE → instantShow(curr)', {});
    instantShow(curr);
  }, [text, animate, speed, loadedFromHistory]);

  /* ---------------- CLEANUP ---------------- */
  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, []);

  return (
    <div className="typing-animated-wrapper">
      <div className="message-text">{displayedText}</div>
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
};
