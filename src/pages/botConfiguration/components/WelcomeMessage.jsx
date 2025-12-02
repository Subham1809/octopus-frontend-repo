import PropTypes from 'prop-types';
import React, { useState, useEffect } from 'react';
import './WelcomeMessage.css';

const WelcomeMessage = ({ config, loading, saving, onSave, userRole }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [savedMessage, setSavedMessage] = useState('');
  const [tempMessage, setTempMessage] = useState('');
  const maxMessageLength = 400;

  // Initialize from parent prop
  useEffect(() => {
    if (config && config.welcomeMessage) {
      setSavedMessage(config.welcomeMessage);
      setTempMessage(config.welcomeMessage);
    }
  }, [config]);

  const handleSave = () => {
    if (onSave && tempMessage && tempMessage.length <= maxMessageLength) {
      onSave(tempMessage);
      setSavedMessage(tempMessage);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setTempMessage(savedMessage);
    setIsEditing(false);
  };

  const [firstLine, ...restLines] = savedMessage.split('\n');
  const restText = restLines.join('\n');

  return (
    <div className="welcome-card">
      <div className="welcome-header">
        <h3>Welcome Message</h3>
        {userRole === 'super_admin' && !isEditing && !loading && (
          <button
            aria-label="Edit welcome message"
            className="edit-btn"
            onClick={() => setIsEditing(true)}
          >
            Edit
          </button>
        )}
      </div>

      {!loading &&
        (isEditing ? (
          <div className="welcome-edit">
            <textarea
              maxLength={maxMessageLength} // limit characters to 400
              rows={3}
              value={tempMessage}
              onChange={(e) => setTempMessage(e.target.value)}
            />
            <div className="welcome-actions">
              <button
                className="cancel-btn"
                disabled={saving}
                onClick={handleCancel}
              >
                Cancel
              </button>
              <button
                className="save-btn"
                disabled={saving || tempMessage.length > maxMessageLength} // Disable Save button if max length is exceeded
                onClick={handleSave}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        ) : (
          <div className="welcome-body">
            <p>
              <strong>{firstLine}</strong>
            </p>
            <p>{restText}</p>
          </div>
        ))}
    </div>
  );
};

// ---------------- PropTypes ----------------
WelcomeMessage.propTypes = {
  config: PropTypes.shape({
    id: PropTypes.string,
    welcomeMessage: PropTypes.string,
  }),
  loading: PropTypes.bool,
  saving: PropTypes.bool,
  onSave: PropTypes.func,
  userRole: PropTypes.string,
};

export default WelcomeMessage;
