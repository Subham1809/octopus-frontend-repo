import PropTypes from 'prop-types';
import React from 'react';
import { Modal, Button } from 'react-bootstrap';

import { ReactComponent as DeleteIconRed } from '../../../assets/DeleteIconRed.svg';

const DeletePopup = ({ show, handleClose, handleDelete, userName }) => {
  return (
    <Modal
      centered
      backdrop="static"
      keyboard={false}
      show={show}
      onHide={handleClose}
    >
      <Modal.Body className="text-start p-4">
        {/* Icon */}
        <div className="mb-3">
          <DeleteIconRed style={{ width: '50px' }} />
        </div>

        {/* Title */}
        <h5 className="fw-bold">Delete</h5>

        {/* Message (escaped quotes) */}
        <p className="mb-0">
          Are you sure you want to delete &quot;<b>{userName}</b>&quot;?
        </p>
      </Modal.Body>

      <Modal.Footer className="justify-content-end px-4 pb-4">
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

DeletePopup.propTypes = {
  show: PropTypes.bool.isRequired,
  handleClose: PropTypes.func.isRequired,
  handleDelete: PropTypes.func.isRequired,
  userName: PropTypes.string, // can be null
};

export default DeletePopup;
