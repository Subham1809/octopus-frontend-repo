import PropTypes from 'prop-types';
import React from 'react';
import { Modal, Button } from 'react-bootstrap';
import { FaTrashAlt } from 'react-icons/fa';
import './DeleteUserComp.css'; // custom CSS

const DeleteUserComp = ({ show, handleClose, handleDelete, userName }) => {
  return (
    <Modal
      centered
      backdrop="static"
      keyboard={false}
      show={show}
      onHide={handleClose}
    >
      <Modal.Body className="delete-modal-body">
        {/* Icon with circle effect */}
        <div className="delete-icon-wrapper mb-3">
          <FaTrashAlt color="#D6002A" size={30} />
        </div>

        {/* Heading */}
        <h5 className="fw-bold text-start">Delete User</h5>

        {/* Content */}
        <p className="mb-0 text-start">
          Are you sure you want to delete user <b>{userName}</b> ?
        </p>
      </Modal.Body>

      {/* Footer with Buttons */}
      <Modal.Footer className="border-0 justify-content-end">
        <Button
          className="custom-cancel-btn"
          variant="outline-danger"
          onClick={handleClose}
        >
          Cancel
        </Button>
        <Button
          className="custom-delete-btn"
          variant="danger"
          onClick={handleDelete}
        >
          Yes, Delete
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

// Define PropTypes
DeleteUserComp.propTypes = {
  show: PropTypes.bool.isRequired,
  handleClose: PropTypes.func.isRequired,
  handleDelete: PropTypes.func.isRequired,
  userName: PropTypes.string.isRequired,
};

export default DeleteUserComp;
