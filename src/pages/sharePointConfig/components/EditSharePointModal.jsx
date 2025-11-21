import PropTypes from 'prop-types';
import React, { useState, useEffect } from 'react';
import { Modal, Button, Form } from 'react-bootstrap';

const EditSharePointModal = ({ show, onClose, onSubmit, selectedLibrary }) => {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (selectedLibrary) {
      setName(selectedLibrary.name);
      setUrl(selectedLibrary.url);
    }
  }, [selectedLibrary]);

  const handleSubmit = () => {
    if (!name.trim() || !url.trim()) {
      return;
    }

    onSubmit(selectedLibrary.id, {
      name: name.trim(),
      url: url.trim(),
    });
  };

  const handleClose = () => {
    setName('');
    setUrl('');
    onClose();
  };

  return (
    <Modal show={show} onHide={handleClose} centered backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title>Edit SharePoint Library</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <Form>
          <Form.Group className="mb-3">
            <Form.Label>Site Name (Business Unit)</Form.Label>
            <Form.Control
              className="kuok-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>SharePoint URL</Form.Label>
            <Form.Control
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
          variant="outline-danger"
          onClick={handleClose}
        >
          Cancel
        </Button>

        <Button
          className="btn-primary-cta"
          onClick={handleSubmit}
          disabled={!name.trim() || !url.trim()}
        >
          Update
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

EditSharePointModal.propTypes = {
  show: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  selectedLibrary: PropTypes.object,
};

export default EditSharePointModal;
