import PropTypes from 'prop-types';
import React, { useState } from 'react';
import { Modal, Button, Form, Row, Col, Spinner } from 'react-bootstrap';
import ReactDOM from 'react-dom';
import './AddUser.css';
import { MdDelete } from 'react-icons/md';

import Toast from '../../../components/toast/Toast.jsx';
import {
  CORRELATION_HEADER,
  generateCorrelationId,
  logUIError,
  logUIEvent,
} from '../../../telemetry/index.js';

const ERROR_MISSING_CREDS = 'Missing token or API base URL';
const isValidCompanyEmail = (email) => {
  const regex = /^[\w%+.-]+@kuokgroup\.com\.sg$/;
  return regex.test(email);
};
const AddUser = ({ show, onClose, onSubmit }) => {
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
  const [isLoadingFolders, setIsLoadingFolders] = useState(false);
  const [folderData, setFolderData] = useState([]);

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

  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const businessUnits = {};
  const buList = user.userBusinessUnits || [];

  for (const item of buList) {
    const name = item.sharepointConfig?.name;
    const id = item.sharepointID;

    if (name && id) {
      businessUnits[name] = id;
    }
  }

  const handleChange = async (e) => {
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

        if (value) {
          const sharepointID = businessUnits[value];
          await fetchFolderStructure(sharepointID);
        } else {
          setFolderData([]);
        }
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

  const fetchFolderStructure = async (sharepointID) => {
    let correlationId = generateCorrelationId(); // Default to generating a new correlationId
    const email = user?.email;

    try {
      setIsLoadingFolders(true);
      const baseUrl = process.env.REACT_APP_API_BASE_URL;
      const backendToken = user?.backendToken;

      if (!backendToken || !baseUrl) {
        throw new Error(ERROR_MISSING_CREDS);
      }

      // Log the request
      logUIEvent(
        `${correlationId} | ${email} | frontend | Fetch folder structure request initiated | /api/business-units/folders/${sharepointID} | GET`
      );

      const res = await fetch(
        `${baseUrl}/api/business-units/folders/${sharepointID}`,
        {
          headers: {
            Authorization: `Bearer ${backendToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      // Update correlationId if it's returned in the response headers
      correlationId = res.headers.get(CORRELATION_HEADER) || correlationId;

      if (!res.ok) {
        const text = await res.text();
        throw new Error(
          `Failed to fetch folder structure: ${res.status} - ${text}`
        );
      }

      const data = await res.json();

      // Log the successful response
      logUIEvent(
        `${correlationId} | ${email} | frontend | Fetch folder structure request successful | /api/business-units/folders/${sharepointID} | GET | Response: ${JSON.stringify(data)}`
      );

      setFolderData(data?.folders ?? []);
    } catch (error) {
      // Log the error response
      logUIError(
        `${correlationId} | ${email} | frontend | Fetch folder structure request failed | /api/business-units/folders/${sharepointID} | GET | Error: ${error.message}`
      );
      console.error('Error fetching folder structure:', error);
      showToast('Error fetching folder data.', 'error');
    } finally {
      setIsLoadingFolders(false);
    }
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    const { name, email, role } = formData;

    if (!name || !email || !role) {
      showToast('Please fill in all required fields.', 'error');
      return;
    }

    if (!isValidCompanyEmail(email)) {
      showToast('Email must be a valid kuokgroup.com.sg address.', 'error');
      return;
    }

    let correlationId = generateCorrelationId(); // Default to generating a new correlationId
    const userEmail = user?.email;

    try {
      setIsSaving(true);
      const baseUrl = process.env.REACT_APP_API_BASE_URL;
      const backendToken = user?.backendToken;

      if (!backendToken || !baseUrl) {
        throw new Error(ERROR_MISSING_CREDS);
      }

      const payload = { name, email, role };

      // Log the request
      logUIEvent(
        `${correlationId} | ${userEmail} | frontend | User creation request initiated | /api/users | POST | Payload: ${JSON.stringify(payload)}`
      );

      const res = await fetch(`${baseUrl}/api/users`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${backendToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      // Check for correlation ID in response headers
      correlationId = res.headers.get(CORRELATION_HEADER) || correlationId;

      if (!res.ok) {
        throw new Error('Failed to save user');
      }

      const data = await res.json();

      // Log the successful response
      logUIEvent(
        `${correlationId} | ${userEmail} | frontend | User creation request successful | /api/users | POST | Response: ${JSON.stringify(data)}`
      );

      setIsUserSaved(true);
      showToast('User added successfully.', 'success');
    } catch (error) {
      // Log the error response
      logUIError(
        `${correlationId} | ${userEmail} | frontend | User creation request failed | /api/users | POST | Error: ${error.message}`
      );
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

    let correlationId = generateCorrelationId(); // Default to generating a new correlationId
    const email = user?.email;

    try {
      setIsSaving(true);
      const baseUrl = process.env.REACT_APP_API_BASE_URL;
      const backendToken = user?.backendToken;

      if (!backendToken || !baseUrl) {
        throw new Error(ERROR_MISSING_CREDS);
      }

      // Log the request
      logUIEvent(
        `${correlationId} | ${email} | frontend | Grant permissions request initiated | /api/business-units/grant-permission | POST | Payload: ${JSON.stringify(
          {
            email: formData.email,
            paths: assignedPaths.map((p) => ({
              sharepointID: p.sharepointID,
              path: p.path,
            })),
          }
        )}`
      );

      const res = await fetch(
        `${baseUrl}/api/business-units/grant-permission`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${backendToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: formData.email,
            paths: assignedPaths.map((p) => ({
              sharepointID: p.sharepointID,
              path: p.path,
            })),
          }),
        }
      );

      // Check for correlation ID in response headers
      correlationId = res.headers.get(CORRELATION_HEADER) || correlationId;

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`API Error: ${err}`);
      }

      // Log the successful response
      logUIEvent(
        `${correlationId} | ${email} | frontend | Grant permissions request successful | /api/business-units/grant-permission | POST | Response: Success`
      );

      showToast('User permissions granted successfully.', 'success');

      // trigger user list refresh inside UserScreen
      if (onSubmit) {
        onSubmit();
      }

      onClose();
    } catch (error) {
      // Log the error response
      logUIError(
        `${correlationId} | ${email} | frontend | Grant permissions request failed | /api/business-units/grant-permission | POST | Error: ${error.message}`
      );
      console.error('Error granting permission:', error);
      showToast('Error granting permission. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const availableFleets = folderData.map((f) => f.name);
  const availableVessels = formData.fleet
    ? (folderData
        .find((f) => f.name === formData.fleet)
        ?.children?.map((v) => v.name) ?? [])
    : [];
  const availableDocTypes = formData.vessel
    ? (folderData
        .find((f) => f.name === formData.fleet)
        ?.children?.find((v) => v.name === formData.vessel)
        ?.children?.map((d) => d.name) ?? [])
    : [];

  const handleAddPath = () => {
    const { businessUnit, fleet, vessel, docType } = formData;

    if (!businessUnit) {
      showToast('Please select Business Unit before adding.', 'error');
      return;
    }

    const parts = [fleet, vessel, docType].filter(Boolean);
    const label = [businessUnit, ...parts].join(' / ');

    if (assignedPaths.some((p) => p.label === label)) {
      showToast('This path is already assigned.', 'warning');
      return;
    }

    setAssignedPaths((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${crypto.randomUUID()}`,
        sharepointID: businessUnits[businessUnit],
        path: parts.join('/'),
        label,
      },
    ]);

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
  };

  const handleClose = () => {
    setFormData({
      name: '',
      email: '',
      role: '',
      businessUnit: '',
      fleet: '',
      vessel: '',
      docType: '',
    });
    setAssignedPaths([]);
    setIsUserSaved(false);
    onClose();
  };

  return (
    <>
      <Modal
        centered
        dialogClassName="adduser-modal"
        show={show}
        size="xl"
        onHide={handleClose}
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
                <div className="assign-box">
                  <h6 className="section-title">Assign</h6>
                  <p className="total-count">BU/Fleet/Vessel/Document type</p>
                  <Row className="mb-3 g-3 filter-drop-sect">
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
                          disabled={!formData.businessUnit || isLoadingFolders}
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
                          {availableDocTypes.map((d) => (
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
                      <p className="total-count">
                        Total: {assignedPaths.length}
                      </p>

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
                </div>
              </>
            )}
          </Modal.Body>

          <Modal.Footer className="kuok-modal-footer">
            <Button
              className="custom-cancel-btn"
              disabled={isSaving}
              variant="outline-danger"
              onClick={handleClose}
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

      {toast.show &&
        ReactDOM.createPortal(
          <Toast
            message={toast.message}
            show={toast.show}
            type={toast.type}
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
  onSubmit: PropTypes.func,
};

export default AddUser;
