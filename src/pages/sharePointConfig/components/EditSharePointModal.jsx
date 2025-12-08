import PropTypes from 'prop-types';
import React, { useState, useEffect } from 'react';
import { Modal, Button, Form } from 'react-bootstrap';

const EditSharePointModal = ({ show, onClose, onSubmit, selectedLibrary }) => {
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (selectedLibrary) {
      setUrl(selectedLibrary.url);
    }
  }, [selectedLibrary]);

  const handleSubmit = () => {
    if (!url.trim()) {
      return;
    }

    onSubmit(selectedLibrary.id, {
      url: url.trim(),
    });
  };

  const handleClose = () => {
    onClose();
  };

  return (
    <Modal centered backdrop="static" show={show} onHide={handleClose}>
      <Modal.Header closeButton>
        <Modal.Title>Edit SharePoint Library</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <Form>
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
          disabled={!url.trim()}
          onClick={handleSubmit}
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
