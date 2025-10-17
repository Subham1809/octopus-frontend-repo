import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import { Modal, Button, Form, Row, Col } from 'react-bootstrap';
// import './EditUser.css';
import { MdDelete } from 'react-icons/md';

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
  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        role: user.role || '',
        status: user.status || '',
        businessUnit: '', // always reset, no preselect
        fleet: '',
        vessel: '',
        docType: '',
      });
    }
  }, [user]);

  const [assignedPaths, setAssignedPaths] = useState([
    {
      id: '1758194675432-yfqh18',
      businessUnit: 'PCL',
      fleet: 'Fleet 1',
      vessel: 'Vessel 1',
      docType: 'Technical',
      label: 'PCL / Fleet 1 / Vessel 1 / Technical',
    },
    {
      id: '1758194690169-lmkafr',
      businessUnit: 'POSH',
      fleet: 'Fleet A',
      vessel: 'Vessel Y',
      docType: 'Operational',
      label: 'POSH / Fleet A / Vessel Y / Operational',
    },
    {
      id: '1758194723123-xpqt7n',
      businessUnit: 'PCL',
      fleet: 'Fleet 2',
      vessel: 'Vessel 3',
      docType: 'Technical',
      label: 'PCL / Fleet 2 / Vessel 3 / Technical',
    },
    {
      id: '1758194745890-mnjk12',
      businessUnit: 'POSH',
      fleet: 'Fleet A',
      vessel: 'Vessel X',
      docType: 'Operational',
      label: 'POSH / Fleet A / Vessel X / Operational',
    },
    {
      id: '1758194768543-hgty56',
      businessUnit: 'PCL',
      fleet: 'Fleet 1',
      vessel: 'Vessel 2',
      docType: 'Technical',
      label: 'PCL / Fleet 1 / Vessel 2 / Technical',
    },
  ]);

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

    // Only Business Unit is mandatory
    if (!businessUnit) {
      alert('Please select Business Unit before adding.');
      return;
    }

    // Build label dynamically based on what is selected
    const parts = [businessUnit];
    if (fleet) {
      parts.push(fleet);
    }
    if (vessel) {
      parts.push(vessel);
    }
    if (docType) {
      parts.push(docType);
    }

    const label = parts.join(' / ');

    // Prevent duplicates
    if (assignedPaths.some((p) => p.label === label)) {
      return;
    }

    setAssignedPaths((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        businessUnit,
        fleet,
        vessel,
        docType,
        label,
      },
    ]);

    // Reset all fields
    setFormData((prev) => ({
      ...prev,
      businessUnit: '',
      fleet: '',
      vessel: '',
      docType: '',
    }));
  };

  const handleRemovePath = (id) => {
    setAssignedPaths((prev) => prev.filter((p) => p.id !== id));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const { name, email, role } = formData;

    if (!name || !email || !role) {
      alert('Please fill in all required fields.');
      return;
    }

    const payload = {
      name,
      email,
      role,
      assignments: assignedPaths.map(
        ({ businessUnit, fleet, vessel, docType }) => ({
          businessUnit,
          fleet,
          vessel,
          docType,
        })
      ),
    };

    onSubmit?.(payload);
    onClose();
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
                  required
                  className="kuok-input"
                  id="email"
                  placeholder="Enter Email ID"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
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
                  <option value="Super Admin">Super Admin</option>
                  <option value="Business Admin">Business Admin</option>
                  <option value="Bot User">Bot User</option>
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
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>A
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
                  disabled={!formData.businessUnit} // enable only if BU is selected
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
                  disabled={!formData.fleet} // enable only if Fleet is selected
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
                  disabled={!formData.vessel} // enable only if Vessel is selected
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
                type="button"
                disabled={!formData.businessUnit} // ONLY BU required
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
    </Modal>
  );
};

EditUser.propTypes = {
  show: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func,
  user: PropTypes.shape({
    name: PropTypes.string,
    email: PropTypes.string,
    role: PropTypes.string,
    status: PropTypes.string,
    business: PropTypes.string,
    fleet: PropTypes.string,
    vessel: PropTypes.string,
    docType: PropTypes.string,
  }),
};

EditUser.defaultProps = {
  onSubmit: () => {},
  user: null,
};

export default EditUser;
