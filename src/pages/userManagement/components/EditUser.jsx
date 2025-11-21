import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import { Modal, Button, Form, Row, Col } from 'react-bootstrap';
import { MdDelete } from 'react-icons/md';

import Toast from '../../../components/toast/Toast.jsx';
import {
  generateCorrelationId,
  logUIError,
  logUIEvent,
} from '../../../telemetry/index.js';

// Build payload for removed paths only
const buildRemovedPathsPayload = (removedPaths, user) =>
  removedPaths.map((p) => {
    let sharepointID = p.sharepointID;
    if (!sharepointID && p.userBuId && user?.userBusinessUnits) {
      const bu = user.userBusinessUnits.find((b) => b.id === p.userBuId);
      if (bu) {
        sharepointID = bu.sharepointID;
      }
    }

    const base = { sharepointID };

    if (p.path && p.path.includes('/')) {
      base.path = p.path.split('/').slice(1).join('/');
    }

    base.itemId = p.itemId || '';
    base.sharedId = p.sharedId || '';
    base.userBuId = p.userBuId || '';

    return base;
  });

// Build payload for newly added paths only
const buildAddedPathsPayload = (assignedPaths, originalPaths) =>
  assignedPaths
    .map((p) => {
      // Remove BU prefix for relative path
      const relativePath = p.path.includes('/')
        ? p.path.split('/').slice(1).join('/')
        : '';

      return {
        sharepointID: p.sharepointID,
        path: relativePath, // always include path, even if empty
      };
    })
    .filter((p) => {
      // Skip if this path already exists in original permissions
      return !originalPaths.some(
        (orig) =>
          orig.sharepointID === p.sharepointID &&
          (orig.path || '') === (p.path || '')
      );
    });

const EditUser = ({ show, onClose, user, onUsersListChange }) => {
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

  const [existingPaths, setExistingPaths] = useState([]); // original permissions
  const [assignedPaths, setAssignedPaths] = useState([]); // newly added only

  const [removedPaths, setRemovedPaths] = useState([]);

  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'info',
    duration: 3000,
  });
  const [isChanged, setIsChanged] = useState(false);
  const [originalUserData, setOriginalUserData] = useState(null);

  const showToast = (message, type = 'info', duration = 3000) => {
    setToast({ show: true, message, type, duration });
  };

  useEffect(() => {
    if (user) {
      setOriginalUserData(user);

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

      // CASE 1: User has permissions → normal logic
      if (user.permissions && user.permissions.length > 0) {
        const perms = user.permissions.map((perm) => {
          const bu = user.userBusinessUnits?.find(
            (b) => b.id === perm.userBuId
          );
          const buName = bu?.sharepointConfig?.name || 'Unknown BU';
          const sharepointID = bu?.sharepointID || '';

          return {
            id: perm.id,
            path: `${buName}/${perm.path}`,
            label: `${buName}/${perm.path}`,
            sharepointID,
            userBuId: perm.userBuId,
            itemId: perm.itemId,
            sharedId: perm.sharedId,
            isExisting: true,
          };
        });

        setExistingPaths(perms);
        setAssignedPaths([]);
      }
      // CASE 2: No permissions → auto-fill BU names like "PCL"
      else if (user.userBusinessUnits && user.userBusinessUnits.length > 0) {
        const auto = user.userBusinessUnits.map((bu) => ({
          id: `${Date.now()}-${crypto.randomUUID()}`,
          path: bu.sharepointConfig?.name, // <-- "PCL"
          label: bu.sharepointConfig?.name,
          sharepointID: bu.sharepointID,
          userBuId: bu.id,
          isExisting: false,
        }));

        setExistingPaths([]);
        setAssignedPaths(auto); // <-- SHOW PCL IN UI
      }
      // CASE 3: No permissions + no BU
      else {
        setExistingPaths([]);
        setAssignedPaths([]);
      }

      setRemovedPaths([]);
    }
  }, [user]);

  useEffect(() => {
    const hasFieldChange =
      formData.name !== (user?.name || '') ||
      formData.status !== (user?.status || '');

    const hasPathChange = removedPaths.length > 0 || assignedPaths.length > 0;

    setIsChanged(hasFieldChange || hasPathChange);
  }, [formData, removedPaths, assignedPaths, user]);

  const allPaths = [
    ...existingPaths.map((p) => ({ ...p, isExisting: true })),
    ...assignedPaths.map((p) => ({ ...p, isExisting: false })),
  ];

  const [isLoadingFolders, setIsLoadingFolders] = useState(false);
  const [folderData, setFolderData] = useState([]);

  const loggedInUser = JSON.parse(localStorage.getItem('user') || '{}');
  const businessUnits = {};
  const buList = loggedInUser.userBusinessUnits || [];

  for (const item of buList) {
    const name = item.sharepointConfig?.name;
    const id = item.sharepointID;

    if (name && id) {
      businessUnits[name] = id;
    }
  }

  const fetchFolderStructure = async (sharepointID) => {
    try {
      setIsLoadingFolders(true);
      const baseUrl = process.env.REACT_APP_API_BASE_URL;
      const backendToken = JSON.parse(
        localStorage.getItem('user') || '{}'
      ).backendToken;

      if (!backendToken || !baseUrl) {
        throw new Error('Missing token or API base URL');
      }

      const res = await fetch(
        `${baseUrl}/api/business-units/folders/${sharepointID}`,
        {
          headers: {
            Authorization: `Bearer ${backendToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!res.ok) {
        const text = await res.text();
        throw new Error(
          `Failed to fetch folder structure: ${res.status} - ${text}`
        );
      }

      const data = await res.json();
      setFolderData(data?.folders ?? []);
    } catch (error) {
      console.error('Error fetching folder structure:', error);
      showToast('Error fetching folder data.', 'error');
    } finally {
      setIsLoadingFolders(false);
    }
  };

  const sharepointIDs = {
    PCL: '26728e0b-f1ce-46dc-b23d-50e5834a538e',
    POSH: '1a7b2f36-4c0c-4bc2-a70a-6d82a58b923a',
  };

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

    const relativePath = parts.join('/');
    const displayPath =
      parts.length > 0 ? `${businessUnit}/${relativePath}` : businessUnit;

    // Combine existing + assigned for conflict checking
    const allPathsList = [...existingPaths, ...assignedPaths].map(
      (p) => p.path
    );

    // ---------------------------------------------------------
    //  1. BLOCK ADDING PARENT IF CHILD ALREADY EXISTS
    // Example: existing "PCL/PSM/Alam Kuasa" → block adding "PCL/PSM"
    // ---------------------------------------------------------
    const childExists = allPathsList.some(
      (p) => p !== displayPath && p.startsWith(`${displayPath}/`)
    );

    if (childExists) {
      showToast(
        `Please remove child access first before adding "${displayPath}".`,
        'warning'
      );
      return;
    }

    // ---------------------------------------------------------
    //  2. BLOCK ADDING CHILD IF PARENT ALREADY EXISTS
    // Example: existing "PCL/PSM" → block adding "PCL/PSM/Alam Kuasa"
    // ---------------------------------------------------------
    const parentExists = allPathsList.some(
      (p) => p !== displayPath && displayPath.startsWith(`${p}/`)
    );

    if (parentExists) {
      showToast(
        `Please remove parent access first before adding "${displayPath}".`,
        'warning'
      );
      return;
    }

    // ---------------------------------------------------------
    //  3. Duplicate check (existing + assigned)
    // ---------------------------------------------------------
    const pathAlreadyExists =
      assignedPaths.some((p) => p.path === displayPath) ||
      existingPaths.some((p) => p.path === displayPath);

    if (pathAlreadyExists) {
      showToast('This path is already assigned.', 'warning');
      return;
    }

    // ---------------------------------------------------------
    // Add path
    // ---------------------------------------------------------
    const newPath = {
      id: `${Date.now()}-${globalThis.crypto.randomUUID()}`,
      sharepointID: sharepointIDs[businessUnit],
      path: displayPath,
      label: displayPath,
    };

    setAssignedPaths((prev) => [...prev, newPath]);

    setFormData({
      ...formData,
      businessUnit: '',
      fleet: '',
      vessel: '',
      docType: '',
    });

    showToast('Path added successfully.', 'success');
  };

  const handleRemovePath = (item) => {
    if (item.isExisting) {
      setRemovedPaths((prev) => [...prev, item]);
      setExistingPaths((prev) => prev.filter((p) => p.id !== item.id));
    } else {
      setAssignedPaths((prev) => prev.filter((p) => p.id !== item.id));
    }
    showToast('Path removed.', 'info');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const { name, status } = formData;
    if (!name || !status) {
      showToast('Please fill in all required fields.', 'error');
      return;
    }

    if (existingPaths.length === 0 && assignedPaths.length === 0) {
      showToast('User must have at least one assigned path.', 'error');
      return;
    }

    const payload = {
      name,
      status,
      removedPaths: buildRemovedPathsPayload(removedPaths, user),
      addedPaths: buildAddedPathsPayload(assignedPaths, existingPaths),
    };

    let correlationId = generateCorrelationId(); // Default to generating a new correlationId
    const email = loggedInUser?.username;

    try {
      // Log the API request before calling it
      logUIEvent(
        `${correlationId} | ${email} | frontend | User update API request initiated | /api/users/${user.id} | PATCH | Payload: ${JSON.stringify(payload)}`
      );

      const baseUrl = process.env.REACT_APP_API_BASE_URL;
      const backendToken = loggedInUser?.backendToken;
      if (!backendToken || !baseUrl) {
        throw new Error('Missing token or API base URL');
      }

      const res = await fetch(`${baseUrl}/api/users/${user.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${backendToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      // Check if the response contains a correlation ID header
      correlationId = res.headers.get('x-correlation-id') || correlationId; // Use the response correlation ID if available

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`API Error ${res.status}: ${err}`);
      }

      // Log the successful response
      const data = await res.json();
      logUIEvent(
        `${correlationId} | ${email} | frontend | User update API request successful | /api/users/${user.id} | PATCH | Response: ${JSON.stringify(data)}`
      );

      showToast('User updated successfully.', 'success');
      onClose();
      onUsersListChange && onUsersListChange();
    } catch (error) {
      // Log the error response
      logUIError(
        `${correlationId} | ${email} | frontend | User update API request failed | /api/users/${user.id} | PATCH | Error: ${error.message}`
      );
      console.error('Error updating user:', error);
      showToast('Failed to update user.', 'error');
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
  const handleClose = () => {
    if (originalUserData) {
      setFormData({
        name: originalUserData.name || '',
        email: originalUserData.email || '',
        role: originalUserData.role || '',
        status: originalUserData.status || '',
        businessUnit: '',
        fleet: '',
        vessel: '',
        docType: '',
      });

      // If user has permissions → normal behavior
      if (user.permissions && user.permissions.length > 0) {
        setExistingPaths(
          user.permissions.map((perm) => {
            const bu = user.userBusinessUnits?.find(
              (b) => b.id === perm.userBuId
            );
            const buName = bu?.sharepointConfig?.name || 'Unknown BU';
            const sharepointID = bu?.sharepointID || '';

            return {
              id: perm.id,
              path: `${buName}/${perm.path}`,
              label: `${buName}/${perm.path}`,
              sharepointID,
              userBuId: perm.userBuId,
              itemId: perm.itemId,
              sharedId: perm.sharedId,
              isExisting: true,
            };
          })
        );
      }
      // If NO permissions BUT has business units → auto-fill assigned paths from BUs
      else if (user.userBusinessUnits && user.userBusinessUnits.length > 0) {
        const autoPaths = user.userBusinessUnits.map((bu) => ({
          id: `${Date.now()}-${crypto.randomUUID()}`,
          path: bu.sharepointConfig?.name, // Example: "PCL"
          label: bu.sharepointConfig?.name,
          sharepointID: bu.sharepointID,
          userBuId: bu.id,
          isExisting: false,
        }));

        setExistingPaths([]); // no original perms
        setAssignedPaths(autoPaths); // pre-fill assigned paths
      } else {
        setExistingPaths([]);
      }

      setAssignedPaths([]);
      setRemovedPaths([]);
    }

    setFolderData([]);
    onClose();
  };

  return (
    <Modal
      centered
      dialogClassName="EditUser-modal"
      show={show}
      size="xl"
      onHide={handleClose}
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
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>
          <div className="assign-box">
            <h6 className="section-title">Assign</h6>
            <p className="total-count">BU/Fleet/Vessel/Document type</p>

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
                    disabled={!formData.fleet || isLoadingFolders}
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
                  <Form.Label className="field-label">Document Type</Form.Label>
                  <Form.Select
                    className="kuok-select"
                    disabled={!formData.vessel || isLoadingFolders}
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
                  className="add-btn w-100"
                  disabled={!formData.businessUnit}
                  type="button"
                  onClick={handleAddPath}
                >
                  +
                </Button>
              </Col>
            </Row>

            {allPaths.length > 0 && (
              <div className="mb-2">
                <h6 className="section-title">Assigned Paths</h6>
                <p className="total-count">Total: {allPaths.length}</p>
                <div className="assigned-paths-scroll">
                  <ul className="assigned-paths-list">
                    {allPaths.map((item, index) => (
                      <li className="assigned-path-item" key={item.id}>
                        <span className="path-text">
                          {index + 1}. {item.path}
                        </span>
                        <button
                          className="path-remove"
                          type="button"
                          onClick={() => handleRemovePath(item)}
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
        </Modal.Body>

        <Modal.Footer className="kuok-modal-footer">
          <Button
            className="custom-cancel-btn"
            variant="outline-danger"
            onClick={handleClose}
          >
            Cancel
          </Button>
          <Button
            className="btn-primary-cta"
            disabled={!isChanged}
            type="submit"
          >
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
  onUsersListChange: PropTypes.func,
  user: PropTypes.object,
};

EditUser.defaultProps = {
  onSubmit: () => {},
  user: null,
};

export default EditUser;
