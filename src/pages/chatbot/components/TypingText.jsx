// TypingText.jsx
import React, { useEffect, useState, useRef } from 'react';
import PropTypes from 'prop-types';

export default function TypingText({
  text = '',
  speed = 20,
  onComplete,
  loadedFromHistory = false, //   new prop
}) {
  const [displayedText, setDisplayedText] = useState('');
  const [hasAnimated, setHasAnimated] = useState(false);
  const prevTextRef = useRef('');

  //   If loaded from sidebar → NO ANIMATION
  useEffect(() => {
    if (loadedFromHistory) {
      setDisplayedText(text);
      setHasAnimated(true);
      return;
    }
  }, [loadedFromHistory, text]);

  //   Track new text
  useEffect(() => {
    if (text !== prevTextRef.current) {
      prevTextRef.current = text;
      setHasAnimated(false);
    }
  }, [text]);

  //   Normal animation logic (only for active session)
  useEffect(() => {
    if (!text || loadedFromHistory) return;

    if (hasAnimated) {
      setDisplayedText(text);
      return;
    }

    setDisplayedText('');
    let i = 0;

    const interval = setInterval(() => {
      setDisplayedText((prev) => prev + text.charAt(i));
      i++;

      if (i >= text.length) {
        clearInterval(interval);
        setHasAnimated(true);
        if (typeof onComplete === 'function') onComplete();
      }
    }, speed);

    return () => clearInterval(interval);
  }, [text, speed, onComplete, hasAnimated, loadedFromHistory]);

  return <div className="message-text">{displayedText}</div>;
}

TypingText.propTypes = {
  text: PropTypes.string.isRequired,
  speed: PropTypes.number,
  onComplete: PropTypes.func,
  loadedFromHistory: PropTypes.bool,
};
