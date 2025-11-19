import PropTypes from 'prop-types';
import React, { useState, useRef } from 'react';
import { Modal, Button, Form } from 'react-bootstrap';
import { FaRegCalendarAlt } from 'react-icons/fa';
import './ExportChatHistoryModal.css';

// Outside helper
const handleKeyDown = (e, ref) => {
  if (e.key === 'Enter' || e.key === ' ') {
    ref.current.showPicker();
  }
};

const ExportChatHistoryModal = ({ show, handleClose, handleExport }) => {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const fromDateRef = useRef(null);
  const toDateRef = useRef(null);

  const onExport = () => {
    if (handleExport) {
      handleExport({ fromDate, toDate });
    }
    handleClose();
  };

  return (
    <Modal
      centered
      backdrop="static"
      keyboard={false}
      show={show}
      onHide={handleClose}
    >
      <Modal.Body>
        <h5 className="modal-title-custom">Export Chat history</h5>

        {/* From Date */}
        <Form.Group className="mb-3">
          <Form.Label className="form-label-custom">From</Form.Label>
          <button
            className="custom-input-wrapper-btn"
            type="button"
            onClick={() => fromDateRef.current.showPicker()}
            onKeyDown={(e) => handleKeyDown(e, fromDateRef)}
          >
            <Form.Control
              readOnly
              className="custom-date-input"
              placeholder="Select date"
              tabIndex={-1}
              type="text"
              value={fromDate}
            />
            <span className="calendar-icon">
              <FaRegCalendarAlt />
            </span>
            <input
              className="hidden-date-input"
              ref={fromDateRef}
              type="date"
              onChange={(e) => setFromDate(e.target.value)}
            />
          </button>
        </Form.Group>

        {/* To Date */}
        <Form.Group className="mb-3">
          <Form.Label className="form-label-custom">To</Form.Label>
          <button
            className="custom-input-wrapper-btn"
            type="button"
            onClick={() => toDateRef.current.showPicker()}
            onKeyDown={(e) => handleKeyDown(e, toDateRef)}
          >
            <Form.Control
              readOnly
              className="custom-date-input"
              placeholder="Select date"
              tabIndex={-1}
              type="text"
              value={toDate}
            />
            <span className="calendar-icon">
              <FaRegCalendarAlt />
            </span>
            <input
              className="hidden-date-input"
              ref={toDateRef}
              type="date"
              onChange={(e) => setToDate(e.target.value)}
            />
          </button>
        </Form.Group>

        {/* Footer Buttons */}
        <div className="d-flex justify-content-end gap-2">
          <Button className="cancel-btn" onClick={handleClose}>
            Cancel
          </Button>
          <Button className="export-btn" onClick={onExport}>
            Export
          </Button>
        </div>
      </Modal.Body>
    </Modal>
  );
};

ExportChatHistoryModal.propTypes = {
  show: PropTypes.bool.isRequired,
  handleClose: PropTypes.func.isRequired,
  handleExport: PropTypes.func.isRequired,
};

export default ExportChatHistoryModal;
