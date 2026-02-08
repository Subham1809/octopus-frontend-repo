import PropTypes from 'prop-types';
import React, { useState } from 'react';
import { Modal, Button, Form } from 'react-bootstrap';

import Toast from '../../../components/toast/Toast.jsx';
import {
  CORRELATION_HEADER,
  generateCorrelationId,
  logUIError,
  logUIEvent,
} from '../../../telemetry';
import { getValidAccessToken } from '../../../utils/auth.js';

const AddSharePointModal = ({ show, onClose, onSubmit }) => {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'success',
    duration: 3000,
  });
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
  };
  const handleSubmit = async () => {
    if (!name.trim() || !url.trim()) {
      return;
    }

    const payload = {
      name: name.trim(),
      url: url.trim(),
    };

    let correlationId = generateCorrelationId(); // Default correlation ID
    const email = JSON.parse(localStorage.getItem('user'))?.username;

    try {
      setLoading(true);

      const backendToken = await getValidAccessToken();

      if (!backendToken) {
        return;
      }

      // Log API request
      logUIEvent(
        `${correlationId} | ${email} | FE | Add SharePoint library request initiated | /api/business-units | POST | Payload: ${JSON.stringify(payload)}`
      );

      const response = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/business-units`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
            'x-correlation-id': correlationId,
          },
          body: JSON.stringify(payload),
        }
      );

      // Use correlation ID from response if available
      correlationId = response.headers.get(CORRELATION_HEADER) || correlationId;

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Failed to create SharePoint Library: ${text}`);
      }

      const createdBU = await response.json();
      showToast('Add SharePoint library request successful', 'success');

      // Log successful response
      logUIEvent(
        `${correlationId} | ${email} | FE | Add SharePoint library request successful | /api/business-units | POST | Response: ${JSON.stringify(createdBU)}`
      );

      // Notify parent component
      if (typeof onSubmit === 'function') {
        onSubmit(createdBU);
      }

      // Reset fields and close modal
      setName('');
      setUrl('');
      onClose();
    } catch (error) {
      // Log API error
      logUIError(
        `${correlationId} | ${email} | FE | Add SharePoint library request failed | /api/business-units | POST | Error: ${error.message}`
      );
      console.error(error);
      showToast('Failed to add SharePoint Library', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setName('');
    setUrl('');
    if (typeof onClose === 'function') {
      onClose();
    }
  };

  return (
    <>
      <Modal centered backdrop="static" show={show} onHide={handleClose}>
        <Modal.Header closeButton>
          <Modal.Title>Add SharePoint Library</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <Form>
            <Form.Group className="mb-3">
              <Form.Label>Site Name (Business Unit)</Form.Label>
              <Form.Control
                className="kuok-input"
                placeholder="Enter library name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>SharePoint URL</Form.Label>
              <Form.Control
                placeholder="https://your-site.sharepoint.com/"
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </Form.Group>
          </Form>
        </Modal.Body>

        <Modal.Footer>
          <Button
            className="custom-cancel-btn"
            disabled={loading}
            variant="outline-danger"
            onClick={handleClose}
          >
            Cancel
          </Button>

          <Button
            className="btn-primary-cta"
            disabled={!name.trim() || !url.trim() || loading}
            onClick={handleSubmit}
          >
            {loading ? 'Submitting...' : 'Submit'}
          </Button>
        </Modal.Footer>
      </Modal>
      {toast.show && (
        <Toast
          duration={toast.duration}
          message={toast.message}
          show={toast.show}
          type={toast.type}
          onClose={() => setToast({ ...toast, show: false })}
        />
      )}
    </>
  );
};

AddSharePointModal.propTypes = {
  show: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
};

export default AddSharePointModal;
