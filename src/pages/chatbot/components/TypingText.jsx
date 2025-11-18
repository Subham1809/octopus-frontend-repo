// TypingText.jsx
import PropTypes from 'prop-types'; // ✔ moved above React (import/order)
import React, { useEffect, useState, useRef } from 'react';

import './ChatBox.css'; // ✔ newline before non-import

/* eslint-disable-next-line sonarjs/cognitive-complexity */
export default function TypingText({
  text = '',
  speed = 20,
  onComplete,
  loadedFromHistory = false,
}) {
  const [displayedText, setDisplayedText] = useState('');
  const initialTextRef = useRef(null);
  const intervalRef = useRef(null);
  const completeFired = useRef(false);

  // -------- History mode: full text instantly --------
  useEffect(() => {
    if (loadedFromHistory) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      initialTextRef.current = text || '';
      setDisplayedText(text || '');
      completeFired.current = true;
    }
  }, [loadedFromHistory, text]);

  // -------- Live typing mode --------
  /* eslint-disable-next-line sonarjs/cognitive-complexity */
  useEffect(() => {
    if (loadedFromHistory) {
      return;
    }

    if (!text || !text.trim()) {
      return;
    }

    if (initialTextRef.current && initialTextRef.current !== text) {
      return;
    }

    if (!initialTextRef.current) {
      const target = text;
      initialTextRef.current = target;
      completeFired.current = false;

      setDisplayedText('');

      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }

      let i = 0;
      intervalRef.current = setInterval(() => {
        i += 1;
        setDisplayedText(target.slice(0, i));

        if (i >= target.length) {
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
          }
          intervalRef.current = null;

          if (!completeFired.current && typeof onComplete === 'function') {
            completeFired.current = true;
            onComplete();
          }
        }
      }, speed);

      return;
    }

    if (initialTextRef.current) {
      if (!completeFired.current && typeof onComplete === 'function') {
        completeFired.current = true;
        onComplete();
      }

      if (displayedText !== initialTextRef.current) {
        setDisplayedText(initialTextRef.current);
      }
    }
  }, [text, speed, onComplete, loadedFromHistory, displayedText]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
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
};
