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
    <div className="filter-modal-overlay" role="dialog" aria-modal="true">
      <div className="filter-modal">
        {/* Header */}
        <div className="filter-header">
          <h4>Filter</h4>
          <button
            type="button"
            className="filter-close"
            onClick={handleClose}
            aria-label="Close filter modal"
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
                id="status-active"
                type="radio"
                name="status"
                value="active"
                checked={filters.status === 'active'}
                onChange={handleChange}
              />
              Active
            </label>
            <label htmlFor="status-inactive">
              <input
                id="status-inactive"
                type="radio"
                name="status"
                value="inactive"
                checked={filters.status === 'inactive'}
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
            id="role"
            name="role"
            value={filters.role}
            onChange={handleChange}
            className="filter-select"
          >
            <option value="">Select</option>
            <option value="Super Admin">Super Admin</option>
            <option value="Business Admin">Business Admin</option>
            <option value="Bot User">Bot User</option>
          </select>
        </div>

        {/* Business Unit Filter */}
        <div className="filter-group">
          <label htmlFor="businessUnit">Business Unit</label>
          <select
            id="businessUnit"
            name="businessUnit"
            value={filters.businessUnit}
            onChange={handleChange}
            className="filter-select"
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
            type="button"
            className="filter-btn-cancel"
            onClick={handleClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="filter-btn-apply"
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
