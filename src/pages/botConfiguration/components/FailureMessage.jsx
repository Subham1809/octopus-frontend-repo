import PropTypes from 'prop-types';
import React, { useState, useEffect } from 'react';
import './FailureMessage.css';

const DEFAULT_TEXT =
  'Bot Is Unable To Find The Answer. Please Provide More Detailed Query.';

// Define the constant for the character limit
const CHAR_LIMIT = 150;

const DEFAULT_MESSAGES = [
  { id: 1, label: 'Failure message 1 (Failure primary)', text: DEFAULT_TEXT },
  { id: 2, label: 'Failure message 2 (Failure Secondary)', text: DEFAULT_TEXT },
  { id: 3, label: 'Failure message 3 (Failure Secondary)', text: DEFAULT_TEXT },
];

const FailureMessage = ({ config, loading, saving, onSave, userRole }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [savedMessages, setSavedMessages] = useState(DEFAULT_MESSAGES);
  const [tempMessages, setTempMessages] = useState(DEFAULT_MESSAGES);

  // Initialize from parent config
  useEffect(() => {
    if (config) {
      const messages = [
        {
          id: 1,
          label: 'Failure message 1 (Failure primary)',
          text: config.failureMessage1 || DEFAULT_TEXT,
        },
        {
          id: 2,
          label: 'Failure message 2 (Failure Secondary)',
          text: config.failureMessage2 || DEFAULT_TEXT,
        },
        {
          id: 3,
          label: 'Failure message 3 (Failure Secondary)',
          text: config.failureMessage3 || DEFAULT_TEXT,
        },
      ];
      setSavedMessages(messages);
      setTempMessages(messages);
    }
  }, [config]);

  const handleChange = (id, value) => {
    setTempMessages((prev) =>
      prev.map((msg) => (msg.id === id ? { ...msg, text: value } : msg))
    );
  };

  const handleSave = () => {
    if (onSave) {
      const updatedMessages = {
        failureMessage1: tempMessages[0].text,
        failureMessage2: tempMessages[1].text,
        failureMessage3: tempMessages[2].text,
      };
      onSave(updatedMessages); // call parent to update API
    }
    setSavedMessages(tempMessages);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setTempMessages(savedMessages);
    setIsEditing(false);
  };

  if (loading) {
    return <div className="failure-card">Loading failure messages...</div>;
  }

  return (
    <div className="failure-card">
      <div className="failure-header">
        <h3>Failure Message</h3>
        {userRole === 'super_admin' && !isEditing && !loading && (
          <button
            aria-label="Edit failure messages"
            className="edit-btn"
            onClick={() => setIsEditing(true)}
          >
            Edit
          </button>
        )}
      </div>

      {isEditing ? (
        <div className="failure-edit">
          {tempMessages.map((msg) => (
            <div className="failure-edit-item" key={msg.id}>
              <label>{msg.label}</label>
              <input
                maxLength={CHAR_LIMIT}
                type="text"
                value={msg.text}
                onChange={(e) => handleChange(msg.id, e.target.value)}
              />
            </div>
          ))}

          <div className="failure-actions">
            <button
              className="cancel-btn"
              disabled={saving}
              onClick={handleCancel}
            >
              Cancel
            </button>
            <button className="save-btn" disabled={saving} onClick={handleSave}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      ) : (
        <div className="failure-body">
          {savedMessages.map((msg) => (
            <div className="failure-item" key={msg.id}>
              <span className="failure-label">{msg.label}</span>
              <p className="failure-text">{msg.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

FailureMessage.propTypes = {
  config: PropTypes.shape({
    failureMessage1: PropTypes.string,
    failureMessage2: PropTypes.string,
    failureMessage3: PropTypes.string,
  }),
  loading: PropTypes.bool,
  saving: PropTypes.bool,
  onSave: PropTypes.func,
  userRole: PropTypes.string,
};

FailureMessage.defaultProps = {
  config: null,
  loading: false,
  saving: false,
  onSave: null,
};

export default FailureMessage;
