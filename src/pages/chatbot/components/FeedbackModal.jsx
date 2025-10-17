import PropTypes from 'prop-types';
import React, { useState } from 'react';
import { Modal, Button, Form } from 'react-bootstrap';
import './FeedbackModal.css';

export default function FeedbackModal({ show, onClose, onSubmit }) {
  const [remark, setRemark] = useState('');

  const handleFormSubmit = () => {
    if (onSubmit) {
      onSubmit(remark);
    }
    setRemark('');
    onClose(); // close modal after submit
  };

  return (
    <Modal
      centered
      contentClassName="feedback-modal-content"
      dialogClassName="feedback-modal"
      show={show}
      onHide={onClose}
    >
      <Modal.Header closeButton>
        <Modal.Title>Give Feedback</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <Form.Group controlId="feedbackRemark">
          <Form.Label>Remark</Form.Label>
          <Form.Control
            as="textarea"
            placeholder="Feedback here"
            rows={4}
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
          />
        </Form.Group>
      </Modal.Body>

      <Modal.Footer className="feedback-footer">
        <Button className="cancel-btn" onClick={onClose}>
          Cancel
        </Button>
        <Button
          className="submit-btn"
          disabled={!remark.trim()}
          onClick={handleFormSubmit}
        >
          Submit
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

FeedbackModal.propTypes = {
  show: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
};
