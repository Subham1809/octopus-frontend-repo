import PropTypes from 'prop-types';
import React, { useState, useEffect } from 'react';
import { Dropdown } from 'react-bootstrap';
import './AiModel.css';

const MODELS = ['GPT 4o', 'GPT 5', 'GPT 4.1'];

const AiModel = ({ config, loading, saving, onSave }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [selectedModel, setSelectedModel] = useState('GPT 4o');
  const [tempModel, setTempModel] = useState(selectedModel);

  // Load model from config when available
  useEffect(() => {
    if (config && config.AiModel) {
      setSelectedModel(config.AiModel);
      setTempModel(config.AiModel);
    }
  }, [config]);

  const handleSave = async () => {
    setSelectedModel(tempModel);
    setIsEditing(false);

    if (onSave) {
      // Call parent handler to PATCH
      await onSave({ AiModel: tempModel });
    }
  };

  const handleCancel = () => {
    setTempModel(selectedModel);
    setIsEditing(false);
  };

  if (loading) {
    return <div className="ai-card">Loading AI model...</div>;
  }

  return (
    <div className="ai-card">
      <div className="ai-card-header">
        <h3>AI Model</h3>
        {!isEditing && !saving && (
          <button className="edit-btn" onClick={() => setIsEditing(true)}>
            Edit
          </button>
        )}
      </div>

      {isEditing ? (
        <div className="ai-edit-section">
          <label htmlFor="aiModelDropdown" className="ai-label">
            Select Model
          </label>
          <Dropdown className="custom-dropdown">
            <Dropdown.Toggle id="aiModelDropdown" className="custom-toggle">
              {tempModel}
            </Dropdown.Toggle>

            <Dropdown.Menu className="custom-menu">
              {MODELS.map((model) => (
                <Dropdown.Item
                  key={model}
                  className={`dropdown-item-custom ${
                    tempModel === model ? 'active-item' : ''
                  }`}
                  onClick={() => setTempModel(model)}
                >
                  {model}
                </Dropdown.Item>
              ))}
            </Dropdown.Menu>
          </Dropdown>

          <div className="ai-actions">
            <button
              className="cancel-btn"
              onClick={handleCancel}
              disabled={saving}
            >
              Cancel
            </button>
            <button className="save-btn" onClick={handleSave} disabled={saving}>
              Save Changes
            </button>
          </div>
        </div>
      ) : (
        <div className="ai-view-section">
          <span className="ai-label">Select Model</span>
          <div className="custom-toggle">{selectedModel}</div>
        </div>
      )}
    </div>
  );
};

AiModel.propTypes = {
  config: PropTypes.shape({
    AiModel: PropTypes.string,
  }),
  loading: PropTypes.bool,
  saving: PropTypes.bool,
  onSave: PropTypes.func,
};

AiModel.defaultProps = {
  config: null,
  loading: false,
  saving: false,
  onSave: null,
};

export default AiModel;
