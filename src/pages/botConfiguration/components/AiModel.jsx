import PropTypes from 'prop-types';
import React, { useState, useEffect } from 'react';
import { Dropdown } from 'react-bootstrap';
import './AiModel.css';

const MODELS = ['GPT 4o', 'GPT 5', 'GPT 4.1'];

const AiModel = ({ config, loading, saving, onSave, userRole }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [selectedModel, setSelectedModel] = useState('GPT 4o');
  const [tempModel, setTempModel] = useState(selectedModel);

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
        {userRole === 'super_admin' && !isEditing && !saving && (
          <button className="edit-btn" onClick={() => setIsEditing(true)}>
            Edit
          </button>
        )}
      </div>

      {isEditing ? (
        <div className="ai-edit-section">
          <label className="ai-label" htmlFor="aiModelDropdown">
            Select Model
          </label>
          <Dropdown className="custom-dropdown">
            <Dropdown.Toggle className="custom-toggle" id="aiModelDropdown">
              {tempModel}
            </Dropdown.Toggle>

            <Dropdown.Menu className="custom-menu">
              {MODELS.map((model) => (
                <Dropdown.Item
                  className={`dropdown-item-custom ${
                    tempModel === model ? 'active-item' : ''
                  }`}
                  key={model}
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
              disabled={saving}
              onClick={handleCancel}
            >
              Cancel
            </button>
            <button className="save-btn" disabled={saving} onClick={handleSave}>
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
  userRole: PropTypes.string,
};

AiModel.defaultProps = {
  config: null,
  loading: false,
  saving: false,
  onSave: null,
};

export default AiModel;
