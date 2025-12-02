import PropTypes from 'prop-types';
import React from 'react';
import { Modal, Button } from 'react-bootstrap';
import './DeleteUserComp.css'; // custom CSS

import { ReactComponent as DeleteIconRed } from '../../../assets/DeleteIconRed.svg';

const DeleteUserComp = ({ show, handleClose, handleDelete, userName }) => {
  return (
    <Modal
      centered
      backdrop="static"
      dialogClassName="custom-modal-width"
      keyboard={false}
      show={show}
      onHide={handleClose}
    >
      <Modal.Body className="delete-modal-body">
        {/* Icon with circle effect */}
        <div className=" mb-3">
          <DeleteIconRed style={{ width: '50px' }} />
        </div>

        {/* Heading */}
        <h5 className="fw-bold text-start">Delete User</h5>

        {/* Content */}
        <p className="mb-0 text-start">
          Are you sure you want to delete user &quot;<b>{userName}</b>&quot; ?
        </p>
      </Modal.Body>

      {/* Footer with Buttons */}
      <Modal.Footer className="delete-footer justify-content-end">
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
