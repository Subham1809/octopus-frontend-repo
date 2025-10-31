import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import './UserFilters.css';

const UserFilters = ({ show, handleClose, handleApply, initialFilters }) => {
  const [filters, setFilters] = useState(initialFilters);

  // Sync local filters whenever parent updates
  useEffect(() => {
    setFilters(initialFilters);
  }, [initialFilters]);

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
    <div aria-modal="true" className="filter-modal-overlay" role="dialog">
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
              Active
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
              Inactive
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
            <option value="super_admin">Super Admin</option>
            <option value="business_admin">Business Admin</option>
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
            <option value="POSH">POSH</option>
            <option value="PCL">PCL</option>
            <option value="POSH/PCL">POSH/PCL</option>
          </select>
        </div>

        {/* Footer */}
        <div className="filter-footer">
          <button
            className="filter-btn-cancel"
            type="button"
            onClick={handleClose}
          >
            Cancel
          </button>
          <button
            className="filter-btn-apply"
            type="button"
            onClick={applyFilters}
          >
            Apply
          </button>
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
};

export default UserFilters;
