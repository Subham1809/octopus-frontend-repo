import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import './UserFilters.css';
import { Button } from 'react-bootstrap';

const UserFilters = ({
  show,
  handleClose,
  handleApply,
  initialFilters,
  userRole,
}) => {
  const [filters, setFilters] = useState(initialFilters);

  useEffect(() => {
    setFilters(initialFilters);
  }, [initialFilters]);
  // eslint-disable-next-line no-console
  console.log('userRole', userRole);
  if (!show) {
    return null;
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const applyFilters = () => {
    handleApply(filters);
    handleClose();
  };

  return (
    // <dialog open className="filter-modal-overlay">
    <div className="filter-modal-overlay">
      <div className="filter-modal">
        {/* Header */}
        <div className="filter-header">
          <h4>Filter</h4>
          <button
            aria-label="Close filter modal"
            className="filter-close"
            type="button"
            onClick={handleClose}
          >
            ✕
          </button>
        </div>

        {/* Status Filter */}
        <div className="filter-group">
          <span>Status</span>
          <div className="filter-status-options">
            <label htmlFor="status-active">
              <input
                checked={filters.status === 'active'}
                id="status-active"
                name="status"
                type="radio"
                value="active"
                onChange={handleChange}
              />
              <span>Active</span>
            </label>

            <label htmlFor="status-inactive">
              <input
                checked={filters.status === 'inactive'}
                id="status-inactive"
                name="status"
                type="radio"
                value="inactive"
                onChange={handleChange}
              />
              <span>Inactive</span>
            </label>
          </div>
        </div>

        {/* Role Filter */}
        <div className="filter-group">
          <label htmlFor="role">Role</label>
          <select
            className="filter-select"
            id="role"
            name="role"
            value={filters.role}
            onChange={handleChange}
          >
            <option value="">Select</option>
            {userRole.role.toLowerCase() === 'super_admin' && (
              <>
                <option value="super_admin">Super Admin</option>
                <option value="business_admin">Business Admin</option>
              </>
            )}
            <option value="user">Bot User</option>
          </select>
        </div>

        {/* Business Unit Filter */}
        <div className="filter-group">
          <label htmlFor="businessUnit">Business Unit</label>
          <select
            className="filter-select"
            id="businessUnit"
            name="businessUnit"
            value={filters.businessUnit}
            onChange={handleChange}
          >
            <option value="">Select</option>
            {userRole.userBusinessUnits.map((item) => (
              <option key={item.id} value={item.sharepointConfig.name}>
                {item.sharepointConfig.name}
              </option>
            ))}
          </select>
        </div>

        {/* Footer */}
        <div className="filter-footer">
          <Button
            className="custom-cancel-btn"
            variant="outline-danger"
            onClick={handleClose}
          >
            Cancel
          </Button>
          <Button
            className="btn-primary-cta"
            type="submit"
            onClick={applyFilters}
          >
            Apply
          </Button>
        </div>
      </div>
    </div>
  );
};

UserFilters.propTypes = {
  show: PropTypes.bool.isRequired,
  handleClose: PropTypes.func.isRequired,
  handleApply: PropTypes.func.isRequired,
  initialFilters: PropTypes.shape({
    status: PropTypes.string,
    role: PropTypes.string,
    businessUnit: PropTypes.string,
  }).isRequired,
  userRole: PropTypes.object,
};

export default UserFilters;
