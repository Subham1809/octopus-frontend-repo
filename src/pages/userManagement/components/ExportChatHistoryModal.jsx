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
      show={show}
      onHide={handleClose}
      centered
      backdrop="static"
      keyboard={false}
    >
      <Modal.Body>
        <h5 className="modal-title-custom">Export Chat history</h5>

        {/* From Date */}
        <Form.Group className="mb-3">
          <Form.Label className="form-label-custom">From</Form.Label>
          <div
            className="custom-input-wrapper"
            role="button"
            tabIndex={0}
            onClick={() => fromDateRef.current.showPicker()}
            onKeyDown={(e) => handleKeyDown(e, fromDateRef)}
          >
            <Form.Control
              type="text"
              readOnly
              value={fromDate}
              placeholder="Select date"
              className="custom-date-input"
            />
            <span
              className="calendar-icon"
              role="button"
              tabIndex={0}
              onClick={() => fromDateRef.current.showPicker()}
              onKeyDown={(e) => handleKeyDown(e, fromDateRef)}
            >
              <FaRegCalendarAlt />
            </span>
            <input
              type="date"
              ref={fromDateRef}
              className="hidden-date-input"
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
        </Form.Group>

        {/* To Date */}
        <Form.Group className="mb-3">
          <Form.Label className="form-label-custom">To</Form.Label>
          <div
            className="custom-input-wrapper"
            role="button"
            tabIndex={0}
            onClick={() => toDateRef.current.showPicker()}
            onKeyDown={(e) => handleKeyDown(e, toDateRef)}
          >
            <Form.Control
              type="text"
              readOnly
              value={toDate}
              placeholder="Select date"
              className="custom-date-input"
            />
            <span
              className="calendar-icon"
              role="button"
              tabIndex={0}
              onClick={() => toDateRef.current.showPicker()}
              onKeyDown={(e) => handleKeyDown(e, toDateRef)}
            >
              <FaRegCalendarAlt />
            </span>
            <input
              type="date"
              ref={toDateRef}
              className="hidden-date-input"
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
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
