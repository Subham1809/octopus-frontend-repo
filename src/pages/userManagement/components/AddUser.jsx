import PropTypes from 'prop-types';
import React, { useState } from 'react';
import { Modal, Button, Form, Row, Col, Spinner } from 'react-bootstrap';
import ReactDOM from 'react-dom';
import './AddUser.css';
import { MdDelete } from 'react-icons/md';

import Toast from '../../../components/toast/Toast.jsx';

const AddUser = ({ show, onClose }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: '',
    businessUnit: '',
    fleet: '',
    vessel: '',
    docType: '',
  });

  const [assignedPaths, setAssignedPaths] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isUserSaved, setIsUserSaved] = useState(false);
  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'success',
  });

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(
      () => setToast({ show: false, message: '', type: 'success' }),
      3000
    );
  };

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

    // Label includes BU for display, but not in the path itself
    const labelParts = [businessUnit, ...parts];
    const label = labelParts.join(' / ');

    if (assignedPaths.some((p) => p.label === label)) {
      showToast('This path is already assigned.', 'warning');
      return;
    }

    const sharepointIDs = {
      PCL: '26728e0b-f1ce-46dc-b23d-50e5834a538e',
      POSH: '1a7b2f36-4c0c-4bc2-a70a-6d82a58b923a',
    };

    const sharepointID = sharepointIDs[businessUnit] || '';

    // Path will only include fleet/vessel/docType (not BU)
    const path = parts.length > 0 ? parts.join('/') : '';

    setAssignedPaths((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        sharepointID,
        path,
        label,
      },
    ]);

    // Reset form selections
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
    setAssignedPaths((prev) => prev.filter((p) => p.id !== id));
    // showToast('Path removed.', 'info');
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    const { name, email, role } = formData;

    if (!name || !email || !role) {
      showToast('Please fill in all required fields.', 'error');
      return;
    }

    try {
      setIsSaving(true);

      const baseUrl = process.env.REACT_APP_API_BASE_URL;
      const userData = JSON.parse(localStorage.getItem('user') || '{}');
      const backendToken = userData.backendToken;

      if (!backendToken || !baseUrl) {
        throw new Error('Missing token or API base URL');
      }

      const res = await fetch(`${baseUrl}/api/users`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${backendToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          email,
          role,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to save user');
      }

      await res.json();
      setIsUserSaved(true);
      showToast('User added successfully.', 'success');
    } catch (error) {
      console.error('Error adding user:', error);
      showToast('Error saving user. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleGrantPermissions = async () => {
    if (assignedPaths.length === 0) {
      showToast('Please add at least one path before submitting.', 'error');
      return;
    }

    try {
      setIsSaving(true);

      const baseUrl = process.env.REACT_APP_API_BASE_URL;
      const userData = JSON.parse(localStorage.getItem('user') || '{}');
      const backendToken = userData.backendToken;

      if (!backendToken || !baseUrl) {
        throw new Error('Missing token or API base URL');
      }

      const permissionPayload = {
        email: formData.email,
        paths: assignedPaths.map((p) => ({
          sharepointID: p.sharepointID,
          path: p.path,
        })),
      };

      const res = await fetch(
        `${baseUrl}/api/business-units/grant-permission`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${backendToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(permissionPayload),
        }
      );

      if (!res.ok) {
        const errText = await res.text();
        console.error('Permission grant failed:', errText);
        throw new Error('Failed to grant permissions');
      }

      showToast('User permissions granted successfully.', 'success');
      onClose();
    } catch (error) {
      console.error('Error granting permission:', error);
      showToast('Error granting permission. Please try again.', 'error');
    } finally {
      setIsSaving(false);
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
    <>
      <Modal
        centered
        dialogClassName="adduser-modal"
        show={show}
        size="xl"
        onHide={onClose}
      >
        <Form noValidate onSubmit={handleSaveUser}>
          <Modal.Header closeButton className="kuok-modal-header">
            <Modal.Title className="kuok-modal-title">Add User</Modal.Title>
          </Modal.Header>

          <Modal.Body className="kuok-modal-body">
            <h6 className="section-title">User details</h6>
            <Row className="g-3 mb-3">
              <Col md={4}>
                <Form.Group>
                  <Form.Label className="field-label">Name</Form.Label>
                  <Form.Control
                    required
                    className="kuok-input"
                    disabled={isUserSaved}
                    id="name"
                    placeholder="Enter Name"
                    type="text"
                    value={formData.name}
                    onChange={handleChange}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label className="field-label">User Email</Form.Label>
                  <Form.Control
                    required
                    className="kuok-input"
                    disabled={isUserSaved}
                    id="email"
                    placeholder="Enter Email ID"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label className="field-label">Role</Form.Label>
                  <Form.Select
                    required
                    className="kuok-select"
                    disabled={isUserSaved}
                    id="role"
                    value={formData.role}
                    onChange={handleChange}
                  >
                    <option value="">Select</option>
                    <option value="super_admin">Super Admin</option>
                    <option value="business_admin">Business Admin</option>
                    <option value="user">Bot User</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            {isUserSaved && (
              <>
                <h6 className="section-title">
                  Assign BU / Fleet / Vessel / Document type
                </h6>

                <Row className="g-3 mb-3 filter-drop-sect">
                  <Col md={3}>
                    <Form.Group>
                      <Form.Label className="field-label">
                        Business Unit
                      </Form.Label>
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

                  <Col md={3}>
                    <Form.Group>
                      <Form.Label className="field-label">
                        Document Type
                      </Form.Label>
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
                      aria-label="Add assignment"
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
                              aria-label="Remove assignment"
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
              </>
            )}
          </Modal.Body>

          <Modal.Footer className="kuok-modal-footer">
            <Button
              className="btn-cancel"
              disabled={isSaving}
              variant="outline-secondary"
              onClick={onClose}
            >
              Cancel
            </Button>
            {isUserSaved ? (
              <Button
                className="btn-primary-cta"
                disabled={isSaving}
                type="button"
                onClick={handleGrantPermissions}
              >
                {isSaving ? (
                  <>
                    <Spinner animation="border" size="sm" /> Submitting...
                  </>
                ) : (
                  'Submit'
                )}
              </Button>
            ) : (
              <Button
                className="btn-primary-cta"
                disabled={isSaving}
                type="submit"
              >
                {isSaving ? (
                  <>
                    <Spinner animation="border" size="sm" /> Adding...
                  </>
                ) : (
                  'Add User'
                )}
              </Button>
            )}
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Toast Notification */}
      {toast.show &&
        ReactDOM.createPortal(
          <Toast
            message={toast.message}
            type={toast.type}
            show={toast.show}
            duration={toast.duration}
            onClose={() => setToast({ ...toast, show: false })}
          />,
          document.body
        )}
    </>
  );
};

AddUser.propTypes = {
  show: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default AddUser;
