import PropTypes from 'prop-types';
import React, { useState, useRef } from 'react';
import { Modal, Button, Form, Spinner } from 'react-bootstrap';
import { FaRegCalendarAlt } from 'react-icons/fa';

import Toast from '../../../components/toast/Toast.jsx'; // Make sure to import the Toast component
import './ExportChatHistoryModal.css';

// Utility to format date as yyyy-mm-dd (required by <input type="date">)
const toInputDateFormat = (date) => {
  const d = new Date(date);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
};

// Today
const today = toInputDateFormat(new Date());

// 12 months ago
const oneYearAgo = toInputDateFormat(
  new Date(new Date().setMonth(new Date().getMonth() - 12))
);

// Function to format date as dd-mm-yyyy
const formatDate = (dateString) => {
  const date = new Date(dateString); // Convert string to Date object

  // Get day, month, and year, using padStart to ensure leading zero if necessary
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const year = date.getFullYear();

  // Return in dd-mm-yyyy format
  return `${day}-${month}-${year}`;
};

// Keydown handler for showing the date picker
const handleKeyDown = (e, ref) => {
  if (e.key === 'Enter' || e.key === ' ') {
    ref.current.showPicker();
  }
};

const ExportChatHistoryModal = ({ show, handleClose, handleExport }) => {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(false);

  const fromDateRef = useRef(null);
  const toDateRef = useRef(null);

  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'info',
    duration: 3000,
  });

  const showToast = (message, type = 'info', duration = 3000) => {
    setToast({ show: true, message, type, duration });
  };

  const onExport = async () => {
    if (!fromDate || !toDate) {
      showToast('Please select both from and to dates', 'error');
      return;
    }

    // Format the dates before passing them to the export function
    const formattedFromDate = formatDate(fromDate);
    const formattedToDate = formatDate(toDate);

    const payload = {
      fromDate: formattedFromDate,
      toDate: formattedToDate,
    };

    // Pass the payload to the parent function for API call
    try {
      if (handleExport) {
        setLoading(true);
        await handleExport(payload);
      }
      handleClose();
      setLoading(false);
    } catch {
      setLoading(false);
      showToast('Failed to export chat history', 'error');
    }
  };

  return (
    <>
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
                max={today}
                min={oneYearAgo}
                ref={fromDateRef}
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);

                  // Reset TO date if it's earlier than new FROM date
                  if (toDate && e.target.value > toDate) {
                    setToDate('');
                  }
                }}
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
                max={today}
                min={fromDate || oneYearAgo} // If FROM not chosen, allow last 12 months
                ref={toDateRef}
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </button>
          </Form.Group>

          {/* Footer Buttons */}
          <div className="d-flex justify-content-end gap-2">
            <Button className="cancel-btn" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              className="export-btn"
              onClick={onExport}
              disabled={loading}
            >
              {loading && (
                <Spinner
                  as="span"
                  animation="border"
                  size="sm"
                  role="status"
                  aria-hidden="true"
                  className="me-2"
                />
              )}
              {loading ? 'Exporting...' : 'Export'}
            </Button>
          </div>
        </Modal.Body>
      </Modal>

      {/* Display Toast Notification */}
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

ExportChatHistoryModal.propTypes = {
  show: PropTypes.bool.isRequired,
  handleClose: PropTypes.func.isRequired,
  handleExport: PropTypes.func.isRequired,
};

export default ExportChatHistoryModal;
