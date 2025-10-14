import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import './Toast.css'; // custom styles

const Toast = ({
  message,
  type = 'success',
  show,
  onClose,
  duration = 3000,
}) => {
  const [visible, setVisible] = useState(show);

  useEffect(() => {
    if (show) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
        setTimeout(() => onClose(), 300); // wait for fade-out
      }, duration);
      return () => clearTimeout(timer); //  valid cleanup
    }

    return () => {}; //  no-op cleanup instead of undefined
  }, [show, duration, onClose]);

  if (!visible) {
    return null;
  }

  return (
    <div className={`toast-notification ${type}`}>
      <span>{message}</span>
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
