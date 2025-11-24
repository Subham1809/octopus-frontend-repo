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
  const prevTextRef = useRef(''); // <-- stores previous stable text
  const intervalRef = useRef(null);
  const completeOnce = useRef(false);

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

    // Case A: First chunk → animate fully if allowed
    if (animate && prev === '') {
      startTyping(0, curr);
      return;
    }

    // Case B: Follow-up chunk: text expanded
    if (curr.length > prev.length) {
      startTyping(prev.length, curr);
      return;
    }

    // Case C: Follow-up chunk: no new text → sync instantly
    instantShow(curr);
  }, [text, animate, speed, loadedFromHistory]);

  /* ---------------- CLEANUP ---------------- */
  useEffect(() => clearTimer, []);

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
