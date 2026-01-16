import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import { AiOutlineClose } from 'react-icons/ai';
import { FaDownload, FaPlus } from 'react-icons/fa';

// Local components
import AddUser from './AddUser.jsx';
import ExportChatHistoryModal from './ExportChatHistoryModal.jsx';
import UserFilters from './UserFilters.jsx'; // your filter modal
import { ReactComponent as FilterIcon } from '../../../assets/filterIcon.svg';
import { ReactComponent as SearchIcon } from '../../../assets/searchIcon.svg';
import { getUser } from '../../../utils/auth.js';

const formatRole = (role) => {
  if (!role) {
    return '-';
  }

  if (role === 'user') {
    return 'Bot User';
  }

  return role
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const UserHeader = ({
  searchQuery,
  setSearchQuery,
  onApplyFilters,
  filters,
  refreshUsers,
  handleExport,
  selectedUsers,
  showToastOut,
}) => {
  // Add User Modal state
  const [showAddUserModal, setShowAddUserModal] = useState(false);

  // Export Chat History Modal state
  const [showExportModal, setShowExportModal] = useState(false);

  // User Filter Modal state
  const [showUserFilters, setShowUserFilters] = useState(false);
  const [userRole, setUserRole] = useState('user');

  useEffect(() => {
    const user = getUser();
    if (user?.role) {
      setUserRole(user);
    }
  }, []);
  // Handle Add User submit
  const handleSubmit = () => {
    setShowAddUserModal(false);

    // trigger parent refresh (UserScreen)
    if (refreshUsers) {
      refreshUsers();
    }
  };

  // Handle Apply Filters
  const handleApplyUserFilters = (filters) => {
    onApplyFilters(filters);
    setShowUserFilters(false);
  };

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h5 className="fw-bold">All Users</h5>
        <div className="d-flex gap-2 align-items-center">
          {/* Search Bar with icons */}
          <div
            className={`search-wrapper position-relative ${
              searchQuery ? 'has-text' : ''
            }`}
          >
            {/* Custom placeholder with icon + text */}
            <div className="search-placeholder">
              <SearchIcon />
              <span>Search</span>
            </div>

            <Form.Control
              className="search-input"
              type="text"
              value={searchQuery}
              onBlur={(e) => e.target.parentNode.classList.remove('focused')}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={(e) => e.target.parentNode.classList.add('focused')}
            />

            {/* Right filter icon (clickable) */}
            <button
              className="filter-icon-btn"
              type="button"
              onClick={() => setShowUserFilters(true)}
            >
              {/* <LiaFilterSolid className="filter-icon" /> */}
              <FilterIcon />
            </button>
          </div>

          {/* Export Button */}
          <Button
            className="userManagement_Header_ExportButton"
            disabled={selectedUsers.length === 0}
            onClick={() => setShowExportModal(true)}
          >
            <FaDownload /> Export Chat history
          </Button>

          {/* Add New User Button */}
          <Button
            className="userManagement_Header_AddUserButton"
            onClick={() => setShowAddUserModal(true)}
          >
            <FaPlus /> Add New User
          </Button>
        </div>
      </div>

      {/*  Filter Pills Section */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-2">
        <div className="d-flex flex-wrap gap-2">
          {filters.role && (
            <div className="d-flex align-items-center bg-light border rounded-pill px-3 py-1">
              <span className="me-2 text-muted">
                Role: {formatRole(filters.role)}
              </span>
              <button
                className="btn btn-sm p-0 border-0 bg-transparent text-secondary"
                onClick={() => onApplyFilters({ ...filters, role: '' })}
              >
                <AiOutlineClose size={14} />
              </button>
            </div>
          )}
          {filters.businessUnit && (
            <div className="d-flex align-items-center bg-light border rounded-pill px-3 py-1">
              <span className="me-2 text-muted">
                Business Unit: {filters.businessUnit}
              </span>
              <button
                className="btn btn-sm p-0 border-0 bg-transparent text-secondary"
                onClick={() => onApplyFilters({ ...filters, businessUnit: '' })}
              >
                <AiOutlineClose size={14} />
              </button>
            </div>
          )}
          {filters.status && (
            <div className="d-flex align-items-center bg-light border rounded-pill px-3 py-1">
              <span className="me-2 text-muted">Status: {filters.status}</span>
              <button
                className="btn btn-sm p-0 border-0 bg-transparent text-secondary"
                onClick={() => onApplyFilters({ ...filters, status: '' })}
              >
                <AiOutlineClose size={14} />
              </button>
            </div>
          )}
        </div>
        <div>
          {(filters.role || filters.businessUnit || filters.status) && (
            <button
              className="btn btn-link p-0 text-decoration-none text-danger"
              onClick={() =>
                onApplyFilters({ status: '', role: '', businessUnit: '' })
              }
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Add User Modal */}
      <AddUser
        show={showAddUserModal}
        showToastOut={showToastOut}
        userRole={userRole.role}
        onClose={() => setShowAddUserModal(false)}
        onSubmit={handleSubmit}
      />

      {/* Export Chat History Modal */}
      <ExportChatHistoryModal
        handleClose={() => setShowExportModal(false)}
        handleExport={handleExport}
        show={showExportModal}
      />

      {/* User Filters Modal */}
      <UserFilters
        handleApply={handleApplyUserFilters}
        handleClose={() => setShowUserFilters(false)}
        initialFilters={filters}
        show={showUserFilters}
        userRole={userRole}
      />
    </>
  );
};

UserHeader.propTypes = {
  searchQuery: PropTypes.string.isRequired,
  setSearchQuery: PropTypes.func.isRequired,
  onApplyFilters: PropTypes.func.isRequired,
  filters: PropTypes.shape({
    status: PropTypes.string,
    role: PropTypes.string,
    businessUnit: PropTypes.string,
  }).isRequired,
  refreshUsers: PropTypes.func.isRequired,
  handleExport: PropTypes.func.isRequired,
  selectedUsers: PropTypes.arrayOf(PropTypes.string).isRequired,
  showToastOut: PropTypes.func.isRequired,
};

export default UserHeader;
