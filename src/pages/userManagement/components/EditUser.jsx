import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import { Modal, Button, Form, Row, Col } from 'react-bootstrap';
import { MdDelete } from 'react-icons/md';

import Toast from '../../../components/toast/Toast.jsx';

const EditUser = ({ show, onClose, onSubmit, user }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: '',
    status: '',
    businessUnit: '',
    fleet: '',
    vessel: '',
    docType: '',
  });

  const [assignedPaths, setAssignedPaths] = useState([]);
  const [removedPaths, setRemovedPaths] = useState([]);

  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'info',
    duration: 3000,
  });

  const showToast = (message, type = 'info', duration = 3000) => {
    setToast({ show: true, message, type, duration });
  };

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        role: user.role || '',
        status: user.status || '',
        businessUnit: '',
        fleet: '',
        vessel: '',
        docType: '',
      });

      // Preload assigned paths if provided by backend
      setAssignedPaths(user.paths || []);
    }
  }, [user]);

  const businessUnits = {
    PCL: {
      fleets: {
        'Fleet 1': { vessels: ['Vessel 1', 'Vessel 2'] },
        'Fleet 2': { vessels: ['Vessel 3'] },
      },
    },
    POSH: {
      fleets: {
        'Fleet A': { vessels: ['Vessel X', 'Vessel Y'] },
      },
    },
  };

  const docTypes = ['Technical', 'Operational'];

  const sharepointIDs = {
    PCL: '26728e0b-f1ce-46dc-b23d-50e5834a538e',
    POSH: '1a7b2f36-4c0c-4bc2-a70a-6d82a58b923a',
  };

  const handleChange = (e) => {
    const { id, value } = e.target;

    switch (id) {
      case 'businessUnit': {
        setFormData((prev) => ({
          ...prev,
          businessUnit: value,
          fleet: '',
          vessel: '',
          docType: '',
        }));
        break;
      }
      case 'fleet': {
        setFormData((prev) => ({
          ...prev,
          fleet: value,
          vessel: '',
          docType: '',
        }));
        break;
      }
      case 'vessel': {
        setFormData((prev) => ({
          ...prev,
          vessel: value,
          docType: '',
        }));
        break;
      }
      default: {
        setFormData((prev) => ({ ...prev, [id]: value }));
      }
    }
  };

  const handleAddPath = () => {
    const { businessUnit, fleet, vessel, docType } = formData;
    if (!businessUnit) {
      showToast('Please select Business Unit before adding.', 'error');
      return;
    }

    const parts = [];
    if (fleet) {
      parts.push(fleet);
    }
    if (vessel) {
      parts.push(vessel);
    }
    if (docType) {
      parts.push(docType);
    }

    const path = parts.length > 0 ? parts.join('/') : '';
    const label = [businessUnit, ...parts].join(' / ');

    if (assignedPaths.some((p) => p.label === label)) {
      showToast('This path is already assigned.', 'warning');
      return;
    }

    const newPath = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sharepointID: sharepointIDs[businessUnit],
      path,
      label,
    };

    setAssignedPaths((prev) => [...prev, newPath]);
    setFormData((prev) => ({
      ...prev,
      businessUnit: '',
      fleet: '',
      vessel: '',
      docType: '',
    }));
    showToast('Path added successfully.', 'success');
  };

  const handleRemovePath = (id) => {
    const removed = assignedPaths.find((p) => p.id === id);
    if (removed) {
      setRemovedPaths((prev) => [...prev, removed]);
    }
    setAssignedPaths((prev) => prev.filter((p) => p.id !== id));
    showToast('Path removed.', 'info');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, status } = formData;

    if (!name || !status) {
      showToast('Please fill in all required fields.', 'error');
      return;
    }

    const payload = {
      name,
      status,
      removedPaths: removedPaths.map((p) => ({
        sharepointID: p.sharepointID,
        path: p.path,
        itemId: p.itemId || '',
        sharedId: p.sharedId || '',
        userBuId: p.userBuId || '',
      })),
      addedPaths: assignedPaths.map((p) => ({
        sharepointID: p.sharepointID,
        path: p.path,
      })),
    };

    try {
      await onSubmit(payload);
      showToast('User updated successfully.', 'success');
      onClose();
    } catch (error) {
      console.error('Error updating user:', error);
      showToast('Failed to update user.', 'error');
    }
  };

  const availableFleets = formData.businessUnit
    ? Object.keys(businessUnits[formData.businessUnit].fleets)
    : [];

  const availableVessels =
    formData.fleet && formData.businessUnit
      ? businessUnits[formData.businessUnit].fleets[formData.fleet].vessels
      : [];

  return (
    <Modal
      centered
      dialogClassName="EditUser-modal"
      show={show}
      size="xl"
      onHide={onClose}
    >
      <Form noValidate onSubmit={handleSubmit}>
        <Modal.Header closeButton className="kuok-modal-header">
          <Modal.Title className="kuok-modal-title">Edit User</Modal.Title>
        </Modal.Header>

        <Modal.Body className="kuok-modal-body">
          <h6 className="section-title">User details</h6>
          <Row className="g-3 mb-3">
            <Col md={3}>
              <Form.Group>
                <Form.Label className="field-label">Name</Form.Label>
                <Form.Control
                  required
                  className="kuok-input"
                  id="name"
                  placeholder="Enter Name"
                  type="text"
                  value={formData.name}
                  onChange={handleChange}
                />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label className="field-label">User Email</Form.Label>
                <Form.Control
                  disabled
                  required
                  className="kuok-input"
                  id="email"
                  placeholder="Enter Email ID"
                  type="email"
                  value={formData.email}
                />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label className="field-label">Role</Form.Label>
                <Form.Control
                  disabled
                  className="kuok-input"
                  id="role"
                  type="text"
                  value={formData.role}
                />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label className="field-label">Status</Form.Label>
                <Form.Select
                  required
                  className="kuok-select"
                  id="status"
                  value={formData.status}
                  onChange={handleChange}
                >
                  <option value="">Select</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          <h6 className="section-title">
            Assign BU / Fleet / Vessel / Document type
          </h6>
          <Row className="g-3 mb-3 filter-drop-sect">
            <Col md={3}>
              <Form.Group>
                <Form.Label className="field-label">Business Unit</Form.Label>
                <Form.Select
                  className="kuok-select"
                  id="businessUnit"
                  value={formData.businessUnit}
                  onChange={handleChange}
                >
                  <option value="">Select</option>
                  {Object.keys(businessUnits).map((bu) => (
                    <option key={bu} value={bu}>
                      {bu}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>

            <Col md={3}>
              <Form.Group>
                <Form.Label className="field-label">Fleet</Form.Label>
                <Form.Select
                  className="kuok-select"
                  disabled={!formData.businessUnit}
                  id="fleet"
                  value={formData.fleet}
                  onChange={handleChange}
                >
                  <option value="">Select</option>
                  {availableFleets.map((fleet) => (
                    <option key={fleet} value={fleet}>
                      {fleet}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>

            <Col md={3}>
              <Form.Group>
                <Form.Label className="field-label">Vessel</Form.Label>
                <Form.Select
                  className="kuok-select"
                  disabled={!formData.fleet}
                  id="vessel"
                  value={formData.vessel}
                  onChange={handleChange}
                >
                  <option value="">Select</option>
                  {availableVessels.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>

            <Col md={2}>
              <Form.Group>
                <Form.Label className="field-label">Document Type</Form.Label>
                <Form.Select
                  className="kuok-select"
                  disabled={!formData.vessel}
                  id="docType"
                  value={formData.docType}
                  onChange={handleChange}
                >
                  <option value="">Select</option>
                  {docTypes.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>

            <Col className="d-flex align-items-end" md={1}>
              <Button
                className="add-btn w-100"
                disabled={!formData.businessUnit}
                type="button"
                onClick={handleAddPath}
              >
                +
              </Button>
            </Col>
          </Row>

          {assignedPaths.length > 0 && (
            <div className="mb-2">
              <h6 className="section-title">Assigned Paths</h6>
              <p className="total-count">Total: {assignedPaths.length}</p>
              <div className="assigned-paths-scroll">
                <ul className="assigned-paths-list">
                  {assignedPaths.map((path, index) => (
                    <li className="assigned-path-item" key={path.id}>
                      <span className="path-text">
                        {index + 1}. {path.label}
                      </span>
                      <button
                        className="path-remove"
                        type="button"
                        onClick={() => handleRemovePath(path.id)}
                      >
                        <MdDelete size={20} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </Modal.Body>

        <Modal.Footer className="kuok-modal-footer">
          <Button
            className="cancel-btn"
            variant="outline-secondary"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button className="btn-primary-cta" type="submit">
            Submit
          </Button>
        </Modal.Footer>
      </Form>

      {toast.show && (
        <Toast
          duration={toast.duration}
          message={toast.message}
          show={toast.show}
          type={toast.type}
          onClose={() => setToast({ ...toast, show: false })}
        />
      )}
    </Modal>
  );
};

EditUser.propTypes = {
  show: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func,
  user: PropTypes.object,
};

EditUser.defaultProps = {
  onSubmit: () => {},
  user: null,
};

export default EditUser;
