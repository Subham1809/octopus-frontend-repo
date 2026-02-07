import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import { Form, Table, OverlayTrigger, Tooltip } from 'react-bootstrap';

import DeleteUserComp from './DeleteUserComp.jsx';
import EditUser from './EditUser.jsx';
import avatarPlaceholder from '../../../assets/alt-avatar.png';
import { ReactComponent as DeleteIcon } from '../../../assets/DeleteIcon.svg';
import { ReactComponent as EditIcon } from '../../../assets/EditIcon.svg';
import { ReactComponent as ViewIcon } from '../../../assets/ViewIcon.svg';
import Toast from '../../../components/toast/Toast.jsx';
import {
  generateCorrelationId,
  logUIError,
  logUIEvent,
} from '../../../telemetry/index.js';
import { getUser, getValidAccessToken } from '../../../utils/auth.js';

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

const UserTable = ({
  users,
  selectedUsers,
  selectAll,
  toggleSelectAll,
  toggleUserSelect,
  onUsersListChange,
  setLoading,
  onViewUser,
}) => {
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [userToEdit, setUserToEdit] = useState(null);
  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'success',
    duration: 3000,
  });

  const [userRole, setUserRole] = useState('user');

  useEffect(() => {
    const user = getUser();
    if (user?.role) {
      setUserRole(user);
    }
  }, []);
  const DISABLED_CLASS = 'disabled-icon';
  // Show toast notifications
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
  };

  // Handle user deletion
  const handleDeleteClick = (user) => {
    setUserToDelete(user);
    setShowDeleteModal(true);
  };

  // Confirm user deletion from modal
  const handleConfirmDelete = async () => {
    if (!userToDelete) {
      return;
    }

    setShowDeleteModal(false);
    setLoading(true);

    const user = JSON.parse(localStorage.getItem('user'));
    const email = user?.username; // Get email from local storage
    const backendToken = await getValidAccessToken();

    if (!backendToken) {
      return;
    }
    let correlationId = generateCorrelationId(); // Generate correlationId
    try {
      // Log the request to delete user
      logUIEvent(
        `${correlationId} | ${email} | FE | User deletion API request initiated | /api/users/${userToDelete.id} | DELETE`
      );

      const response = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/users/${userToDelete.id}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${backendToken}` },
        }
      );

      // Get the correlationId from response headers
      correlationId = response.headers.get('x-correlation-id') || correlationId;

      if (!response.ok) {
        throw new Error('Failed to delete user');
      }

      showToast(`User "${userToDelete.name}" deleted successfully.`, 'success');
      onUsersListChange?.();

      // Log the response after successful deletion
      logUIEvent(
        `${correlationId} | ${email} | FE | User deletion API request successful | /api/users/${userToDelete.id} | DELETE | Success`
      );
    } catch (error) {
      showToast('Failed to delete user.', 'error');
      // Log the error
      logUIError(
        `${correlationId} | ${email} | FE | User deletion API request failed | /api/users/${userToDelete.id} | DELETE | Error: ${error.message}`
      );
    } finally {
      setLoading(false);
      setUserToDelete(null);
    }
  };

  // Disable actions if more than one user is selected
  const disableActions = selectedUsers.length > 1;

  return (
    <>
      <Table responsive striped className="user-table" variant="dark">
        <thead>
          <tr className="align-items-center">
            <th>
              <Form.Check
                checked={selectAll}
                type="checkbox"
                onChange={toggleSelectAll}
              />
            </th>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Business Unit</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user, idx) => (
            <tr className={idx % 2 === 0 ? 'alt-row' : ''} key={user.id}>
              <td>
                <Form.Check
                  checked={selectedUsers.includes(user.email)}
                  type="checkbox"
                  onChange={() => toggleUserSelect(user.email)}
                />
              </td>
              <td className="align-items-center">
                <img
                  alt={user.name}
                  className="userManagement_UserTable_Avatar"
                  src={user.avatar || avatarPlaceholder}
                />
                <span className="ms-2">{user.name}</span>
              </td>
              <td>{user.email}</td>
              <td>{formatRole(user.role)}</td>
              <td>
                {(user.userBusinessUnits || [])
                  .map((bu) => bu.sharepointConfig?.name)
                  .join(' / ') || '-'}
              </td>
              <td>
                <div
                  className={`status-pill ${user.status?.toLowerCase() === 'active' ? 'active' : 'inactive'}`}
                >
                  <span className="status-dot" />
                  {user.status}
                </div>
              </td>
              <td className="action-icons">
                {userRole.username !== user.email && (
                  <OverlayTrigger
                    overlay={<Tooltip>Delete</Tooltip>}
                    placement="top"
                  >
                    <button
                      aria-label="Delete user"
                      className={disableActions ? DISABLED_CLASS : ''}
                      disabled={disableActions}
                      onClick={() => handleDeleteClick(user)}
                    >
                      <DeleteIcon />
                    </button>
                  </OverlayTrigger>
                )}
                <OverlayTrigger
                  overlay={<Tooltip>Edit</Tooltip>}
                  placement="top"
                >
                  <button
                    aria-label="Edit user"
                    className={disableActions ? DISABLED_CLASS : ''}
                    disabled={disableActions}
                    onClick={() => {
                      setUserToEdit(user);
                      setShowEditUserModal(true);
                    }}
                  >
                    <EditIcon />
                  </button>
                </OverlayTrigger>
                {userRole.username !== user.email && (
                  <OverlayTrigger
                    overlay={<Tooltip>Chat History</Tooltip>}
                    placement="top"
                  >
                    <button
                      aria-label="View user"
                      className={disableActions ? DISABLED_CLASS : ''}
                      disabled={disableActions}
                      onClick={() =>
                        onViewUser({
                          id: user.id,
                          name: user.name,
                          email: user.email,
                          avatar: user.avatar || avatarPlaceholder,
                        })
                      }
                    >
                      <ViewIcon />
                    </button>
                  </OverlayTrigger>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      {userToDelete && (
        <DeleteUserComp
          handleClose={() => setShowDeleteModal(false)}
          handleDelete={handleConfirmDelete}
          show={showDeleteModal}
          userName={userToDelete.name}
        />
      )}

      <EditUser
        show={showEditUserModal}
        showToastOut={showToast}
        user={userToEdit}
        userRole={userRole.role}
        onClose={() => setShowEditUserModal(false)}
        onUsersListChange={onUsersListChange}
      />

      {toast.show && (
        <Toast
          duration={toast.duration}
          message={toast.message}
          show={toast.show}
          type={toast.type}
          onClose={() => setToast({ ...toast, show: false })}
        />
      )}
    </>
  );
};

UserTable.propTypes = {
  users: PropTypes.arrayOf(PropTypes.object).isRequired,
  selectedUsers: PropTypes.arrayOf(PropTypes.string).isRequired,
  selectAll: PropTypes.bool.isRequired,
  toggleSelectAll: PropTypes.func.isRequired,
  toggleUserSelect: PropTypes.func.isRequired,
  onUsersListChange: PropTypes.func,
  setLoading: PropTypes.func.isRequired,
  onViewUser: PropTypes.func.isRequired,
};

export default UserTable;
