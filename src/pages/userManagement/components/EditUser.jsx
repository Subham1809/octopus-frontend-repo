import PropTypes from 'prop-types';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Button, Form, Row, Col } from 'react-bootstrap';
import { MdDelete } from 'react-icons/md';

import Toast from '../../../components/toast/Toast.jsx';
import {
  generateCorrelationId,
  logUIError,
  logUIEvent,
} from '../../../telemetry/index.js';

// Build payload for removed paths only
const buildRemovedPathsPayload = (removedPaths) =>
  removedPaths.map((p) => {
    const payload = {
      sharepointID: p.sharepointID,
      sharedId: p.sharedId || '',
      userBuId: p.userBuId || '',
    };

    // Include path only if it's a subfolder
    if (p.path) {
      ((payload.path = p.path), (payload.itemId = p.itemId));
    }
    return payload;
  });

// Build payload for newly added paths only

const buildAddedPathsPayload = (assignedPaths, originalPaths) =>
  assignedPaths
    .filter((p) => !p.isAuto)
    .map((p) => {
      const buName = p.path.split('/')[0];
      const relativePath = p.path.startsWith(`${buName}/`)
        ? p.path.slice(buName.length + 1)
        : '';

      const payload = { sharepointID: p.sharepointID };
      if (relativePath && relativePath.trim() !== '') {
        payload.path = relativePath;
      }

      return payload;
    })
    .filter(
      (p) =>
        !originalPaths.some(
          (orig) =>
            orig.sharepointID === p.sharepointID &&
            (orig.path || '') === (p.path || '')
        )
    );

// ------------------------
// Helper: Build Original Paths
// ------------------------
const getOriginalPaths = (user) => {
  if (!user) {
    return [];
  }

  // CASE A: User already has explicit permissions
  if (user.permissions?.length > 0) {
    return user.permissions.map((perm) => {
      const bu = user.userBusinessUnits?.find((b) => b.id === perm.userBuId);
      return {
        sharepointID: bu?.sharepointID,
        path: perm.path || '', // relative path only
      };
    });
  }

  // CASE B: User has Business Units but NO explicit permissions → treat BU root as permission
  if (user.userBusinessUnits?.length > 0) {
    return user.userBusinessUnits.map((bu) => ({
      sharepointID: bu.sharepointID,
      path: '',
    }));
  }

  // CASE C: No permissions, no BU
  return [];
};

// ------------------------
// Helper: Build Existing & Assigned UI Paths
// ------------------------
const buildUiPaths = (user) => {
  if (!user) {
    return { existing: [], assigned: [] };
  }
  const existingPaths = [];
  const assignedPaths = [];

  // 1. Add explicit permissions as existing paths
  if (user.permissions?.length > 0) {
    for (const perm of user.permissions) {
      const bu = user.userBusinessUnits?.find((b) => b.id === perm.userBuId);
      const buName = bu?.sharepointConfig?.name;
      const sharepointID = bu?.sharepointID || '';

      existingPaths.push({
        id: perm.id,
        path: `${buName}/${perm.path}`,
        label: `${buName}/${perm.path}`,
        sharepointID,
        userBuId: perm.userBuId,
        itemId: perm.itemId,
        sharedId: perm.sharedId,
        isExisting: true,
      });
    }
  }

  // 2. Add BU roots as UI-only assigned paths (always show in UI)
  if (user.userBusinessUnits?.length > 0) {
    for (const bu of user.userBusinessUnits) {
      const buName = bu.sharepointConfig?.name;
      const sharepointID = bu.sharepointID;

      const hasPermission = user.permissions?.some(
        (perm) => perm.userBuId === bu.id
      );

      // Always show BU in assigned paths if no explicit permission
      if (!hasPermission) {
        assignedPaths.push({
          id: `${Date.now()}-${crypto.randomUUID()}`,
          path: buName,
          label: buName,
          sharepointID,
          userBuId: bu.id,
          isExisting: false,
          isAuto: true, // UI-only by default
          sharedId: bu.sharedId || '', // <-- add this
        });
      }
    }
  }

  return { existing: existingPaths, assigned: assignedPaths };
};

const EditUser = ({
  show,
  onClose,
  user,
  onUsersListChange,
  userRole,
  showToastOut,
}) => {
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
  const isSuperAdmin = formData.role === 'super_admin';

  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'info',
    duration: 3000,
  });
  const [isChanged, setIsChanged] = useState(false);
  const [originalUserData, setOriginalUserData] = useState(null);
  const [originalPaths, setOriginalPaths] = useState([]);

  const showToast = (message, type = 'info', duration = 3000) => {
    setToast({ show: true, message, type, duration });
  };

  useEffect(() => {
    if (!user) {
      return;
    }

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

    // Build original backend state
    const orig = getOriginalPaths(user);
    setOriginalPaths(orig);

    // Build existing + assigned UI paths
    const { existing, assigned } = buildUiPaths(user);
    setExistingPaths(existing);
    setAssignedPaths(assigned);

    setRemovedPaths([]);
  }, [user]);

  useEffect(() => {
    if (!originalUserData) {
      setIsChanged(false);
      return;
    }

    // Check if any form field changed
    const hasFieldChange =
      formData.name !== (originalUserData.name || '') ||
      formData.status !== (originalUserData.status || '') ||
      formData.role !== (originalUserData.role || '');

    const normalizePaths = (paths) =>
      paths.map((p) => `${p.sharepointID}|${p.path || ''}`).sort();

    const normalizedCurrentPaths = normalizePaths([
      ...existingPaths,
      ...assignedPaths,
    ]);
    const normalizedOriginalPaths = normalizePaths(originalPaths);

    const hasPathChange =
      removedPaths.length > 0 ||
      normalizedCurrentPaths.length !== normalizedOriginalPaths.length ||
      normalizedCurrentPaths.some((p, i) => p !== normalizedOriginalPaths[i]);

    setIsChanged(hasFieldChange || hasPathChange);
  }, [
    formData,
    existingPaths,
    assignedPaths,
    removedPaths,
    originalUserData,
    originalPaths,
  ]);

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

  const folderCacheRef = useRef({});

  const fetchFolderStructure = async (sharepointID) => {
    // Check if the folder structure for the given sharepointID is already cached
    if (folderCacheRef.current[sharepointID]) {
      setFolderData(folderCacheRef.current[sharepointID]);
      return;
    }

    let correlationId = generateCorrelationId(); // Default to generating a new correlationId
    const email = loggedInUser?.username; // ADDED

    try {
      setIsLoadingFolders(true);
      const baseUrl = process.env.REACT_APP_API_BASE_URL;
      const backendToken = loggedInUser?.backendToken;

      if (!backendToken || !baseUrl) {
        throw new Error('Missing token or API base URL');
      }

      // Log API request
      logUIEvent(
        `${correlationId} | ${email} | FE | Fetch folder structure initiated | /api/business-units/folders/${sharepointID} | GET`
      );

      const res = await fetch(
        `${baseUrl}/api/business-units/folders/${sharepointID}`,
        {
          headers: {
            Authorization: `Bearer ${backendToken}`,
            'Content-Type': 'application/json',
            'x-correlation-id': correlationId, // ADDED
          },
        }
      );

      // Capture correlation ID from backend
      correlationId = res.headers.get('x-correlation-id') || correlationId;

      if (!res.ok) {
        const text = await res.text();
        throw new Error(
          `Failed to fetch folder structure: ${res.status} - ${text}`
        );
      }

      const data = await res.json();

      // Cache the folder data for future use in useRef (does not trigger re-render)
      folderCacheRef.current[sharepointID] = data?.folders ?? [];

      // Log success
      logUIEvent(
        `${correlationId} | ${email} | FE | Fetch folder structure successful | /api/business-units/folders/${sharepointID} | GET`
      );

      setFolderData(data?.folders ?? []);
    } catch (error) {
      // Log failure
      logUIError(
        `${correlationId} | ${email} | FE | Fetch folder structure failed | /api/business-units/folders/${sharepointID} | GET | Error: ${error.message}`
      );
      console.error('Error fetching folder structure:', error);
      showToast('Error fetching folder data.', 'error');
    } finally {
      setIsLoadingFolders(false);
    }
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
      sharepointID: businessUnits[businessUnit],
      path: displayPath,
      label: displayPath,
      isExisting: false,
      isAuto: false, // explicitly added by user → will be submitted
      userBuId: user.userBusinessUnits.find(
        (b) => b.sharepointConfig?.name === businessUnit
      )?.id,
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
    const buName = item.path.split('/')[0];
    const relativePath = item.path.startsWith(`${buName}/`)
      ? item.path.slice(buName.length + 1)
      : item.path;

    const normalized = {
      ...item,
      path: relativePath && relativePath !== buName ? relativePath : undefined, // undefined if whole BU
    };

    if (item.isExisting || item.isAuto) {
      // treat auto BU as removable
      setRemovedPaths((prev) => [...prev, normalized]);
      setExistingPaths((prev) => prev.filter((p) => p.id !== item.id));
      setAssignedPaths((prev) => prev.filter((p) => p.id !== item.id));
    } else {
      setAssignedPaths((prev) => prev.filter((p) => p.id !== item.id));
    }

    showToast('Path removed.', 'info');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const { name, status, role } = formData;
    if (!name || !status || !role) {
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
      role,
      removedPaths: buildRemovedPathsPayload(removedPaths),
      addedPaths: buildAddedPathsPayload(assignedPaths, originalPaths),
    };

    let correlationId = generateCorrelationId(); // Default to generating a new correlationId
    const email = loggedInUser?.username;

    try {
      // Log the API request before calling it
      logUIEvent(
        `${correlationId} | ${email} | FE | User update API request initiated | /api/users/${user.id} | PATCH | Payload: ${JSON.stringify(payload)}`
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
          'x-correlation-id': correlationId,
        },
        body: JSON.stringify(payload),
      });

      // Check if the response contains a correlation ID header
      correlationId = res.headers.get('x-correlation-id') || correlationId; // Use the response correlation ID if available

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`API Error ${res.status}: ${err}`);
      }

      logUIEvent(
        `${correlationId} | ${email} | FE | User update API request successful | /api/users/${user.id} | PATCH | Status: ${res.status}`
      );

      showToastOut('User updated successfully.', 'success');
      onClose();
      onUsersListChange?.();
    } catch (error) {
      // Log the error response
      logUIError(
        `${correlationId} | ${email} | FE | User update API request failed | /api/users/${user.id} | PATCH | Error: ${error.message}`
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
            const buName = bu?.sharepointConfig?.name;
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
                <Form.Select
                  required
                  className="kuok-select"
                  id="role"
                  value={formData.role}
                  onChange={handleChange}
                >
                  <option value="">Select</option>
                  {userRole === 'super_admin' && (
                    <option value="super_admin">Super Admin</option>
                  )}
                  <option value="business_admin">Business Admin</option>
                  <option value="user">Bot User</option>
                </Form.Select>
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
                    disabled={isSuperAdmin}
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
                    disabled={
                      isSuperAdmin || !formData.businessUnit || isLoadingFolders
                    }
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
                    disabled={
                      isSuperAdmin || !formData.fleet || isLoadingFolders
                    }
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
                    disabled={
                      isSuperAdmin || !formData.vessel || isLoadingFolders
                    }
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
                  disabled={isSuperAdmin || !formData.businessUnit}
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
                          disabled={isSuperAdmin}
                          style={{
                            opacity: isSuperAdmin ? 0.4 : 1,
                            cursor: isSuperAdmin ? 'not-allowed' : 'pointer',
                          }}
                          type="button"
                          onClick={() =>
                            !isSuperAdmin && handleRemovePath(item)
                          }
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
  userRole: PropTypes.string,
  showToastOut: PropTypes.func,
};

EditUser.defaultProps = {
  user: null,
};

export default EditUser;
