import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';

import './Toast.css';
import { ReactComponent as ToastCheck } from '../../assets/toastCheck.svg';

const Toast = ({
  message,
  type = 'success',
  show,
  onClose,
  duration = 3000,
}) => {
  const [visible, setVisible] = useState(show);

  useEffect(() => {
    let timer;

    if (show) {
      setVisible(true);

      timer = setTimeout(() => {
        setVisible(false);
        onClose(); // notify parent
      }, duration);
    } else {
      // If parent hides toast → immediately hide
      setVisible(false);
    }

    // ALWAYS return a cleanup function → ESLint happy
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [show, duration, onClose]);

  if (!visible) {
    return null;
  }

  return (
    <div className={`toast-notification ${type}`}>
      {type === 'success' ? (
        <>
          <ToastCheck style={{ width: '40px', marginRight: '10px' }} />
          <span>{message}</span>
        </>
      ) : (
        <span>{message}</span>
      )}
    </div>
  );
};

Toast.propTypes = {
  message: PropTypes.string.isRequired,
  type: PropTypes.oneOf(['success', 'error', 'info', 'warning']),
  show: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  duration: PropTypes.number,
};

export default Toast;
