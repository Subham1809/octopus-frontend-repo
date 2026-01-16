import PropTypes from 'prop-types';
import React from 'react';
import { Modal, Button } from 'react-bootstrap';
import './AccessPopup.css';

const AccessPopup = ({ show, onClose, title, message, buttonText }) => (
  <Modal
    centered
    backdrop="static"
    className="custom-modal"
    keyboard={false}
    show={show}
    onHide={onClose}
  >
    <Modal.Body className="p-4">
      {/* Icon Section */}
      <div className="modal-icon mb-3 text-start">
        <div className="circle outer-circle">
          <div className="circle middle-circle">
            <div className="circle inner-circle">
              <span className="icon-text">!</span>
            </div>
          </div>
        </div>
      </div>

      {/* Title */}
      <h5 className="modal-title-text">{title}</h5>

      {/* Body Content */}
      <p className="modal-body-text">{message}</p>

      {/* Action Button - Right aligned */}
      <div className="text-end">
        <Button
          className="accessPopUp_CloseButton"
          variant="custom"
          onClick={onClose}
        >
          {buttonText}
        </Button>
      </div>
    </Modal.Body>
  </Modal>
);

AccessPopup.propTypes = {
  show: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  title: PropTypes.string,
  message: PropTypes.oneOfType([PropTypes.string, PropTypes.node]),
  buttonText: PropTypes.string,
};

AccessPopup.defaultProps = {
  title: 'Access Restricted',
  message:
    'You don’t have permission to use the KAIVA Chatbot at the moment. Please contact your administrator to request access.',
  buttonText: 'Logout',
};

export default AccessPopup;
