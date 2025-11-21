import PropTypes from 'prop-types';
import React, { useState } from 'react';
import { Modal, Button, Form } from 'react-bootstrap';

const AddSharePointModal = ({ show, onClose, onSubmit }) => {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim() || !url.trim()) {
      return;
    }

    const payload = {
      name: name.trim(),
      url: url.trim(),
    };

    try {
      setLoading(true);

      const user = JSON.parse(localStorage.getItem('user'));
      const backendToken = user?.backendToken;

      const response = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/business-units`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
          },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) {
        throw new Error('Failed to create SharePoint Library');
      }

      const createdBU = await response.json();

      // Notify parent component
      if (typeof onSubmit === 'function') {
        onSubmit(createdBU);
      }

      // Reset fields
      setName('');
      setUrl('');

      onClose(); // close modal
    } catch (error) {
      console.error(error);
      alert('Failed to add SharePoint Library');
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
    <Modal show={show} onHide={handleClose} centered backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title>Add SharePoint Library</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <Form>
          <Form.Group className="mb-3">
            <Form.Label>Site Name (Business Unit)</Form.Label>
            <Form.Control
              className="kuok-input"
              type="text"
              placeholder="Enter library name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>SharePoint URL</Form.Label>
            <Form.Control
              type="text"
              placeholder="https://your-site.sharepoint.com/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </Form.Group>
        </Form>
      </Modal.Body>

      <Modal.Footer>
        <Button
          variant="outline-danger"
          className="custom-cancel-btn"
          onClick={handleClose}
          disabled={loading}
        >
          Cancel
        </Button>

        <Button
          className="btn-primary-cta"
          onClick={handleSubmit}
          disabled={!name.trim() || !url.trim() || loading}
        >
          {loading ? 'Submitting...' : 'Submit'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

AddSharePointModal.propTypes = {
  show: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
};

export default AddSharePointModal;
