// 📂 UserTable.jsx
import PropTypes from 'prop-types';
import React, { useState } from 'react';
import { Form, Table } from 'react-bootstrap';

//  Import your delete modal
import DeleteUserComp from './DeleteUserComp.jsx';
//  Import Toast
import EditUser from './EditUser.jsx';
import avatarPlaceholder from '../../../assets/BotAvatar.png';
import { ReactComponent as DeleteIcon } from '../../../assets/DeleteIcon.svg';
import { ReactComponent as EditIcon } from '../../../assets/EditIcon.svg';
import { ReactComponent as ViewIcon } from '../../../assets/ViewIcon.svg';
import Toast from '../../../components/toast/Toast.jsx';

const UserTable = ({
  users,
  selectedUsers,
  selectAll,
  toggleSelectAll,
  toggleUserSelect,
  onUserDeleted,
  setLoading,
}) => {
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [userToEdit, setUserToEdit] = useState(null);

  //  Handle Edit User submit
  const handleSubmit = (data) => {
    alert(`User submitted successfully: ${data.name} (${data.email})`);
    setShowEditUserModal(false);
  };
  //  Toast State
  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'success',
  });

  //  Show toast helper
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: '' }), 3000);
  };

  //  When delete icon clicked
  const handleDeleteClick = (user) => {
    setUserToDelete(user);
    setShowDeleteModal(true);
  };

  //  Confirm delete
  // Confirm delete (API integrated)
  const handleConfirmDelete = async () => {
    if (!userToDelete) {
      return;
    }

    // close the modal immediately
    setShowDeleteModal(false);
    setLoading(true); // show loader

    try {
      const baseUrl = process.env.REACT_APP_API_BASE_URL;
      const backendToken = JSON.parse(
        localStorage.getItem('user') || '{}'
      ).backendToken;

      const response = await fetch(`${baseUrl}/api/users/${userToDelete.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${backendToken}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to delete user');
      }

      showToast(`User "${userToDelete.name}" deleted successfully.`, 'success');

      if (onUserDeleted) {
        onUserDeleted(userToDelete.id);
      }
    } catch (error) {
      console.error('Error deleting user:', error);
      showToast('Failed to delete user.', 'error');
    } finally {
      setLoading(false); // hide loader after completion
      setUserToDelete(null);
    }
  };

  return (
    <>
      <Table responsive striped className="user-table" variant="dark">
        <thead>
          <tr>
            <th>
              <Form.Check
                checked={selectAll}
                type="checkbox"
                onChange={toggleSelectAll}
              />
            </th>
            <th>Name</th>
            <th>Role</th>
            <th>Business Unit</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {Array.isArray(users) &&
            users.map((user, idx) => (
              <tr className={idx % 2 === 0 ? 'alt-row' : ''} key={user.id}>
                <td>
                  <Form.Check
                    checked={selectedUsers.includes(user.id)}
                    type="checkbox"
                    onChange={() => toggleUserSelect(user.id)}
                  />
                </td>
                <td className="d-flex align-items-center">
                  <img
                    alt={user.name}
                    className="userManagement_UserTable_Avatar"
                    src={avatarPlaceholder}
                  />
                  <span className="ms-2">{user.name}</span>
                </td>
                <td>{user.role}</td>

                {/* handle nested business unit structure */}
                <td>
                  {(user.userBusinessUnits || [])
                    .map((bu) => bu.sharepointConfig?.name)
                    .filter(Boolean)
                    .join(' / ') || '-'}
                </td>

                <td>
                  <div
                    className={`status-pill ${
                      user.status?.toLowerCase() === 'active'
                        ? 'active'
                        : 'inactive'
                    }`}
                  >
                    <span className="status-dot" />
                    {user.status}
                  </div>
                </td>

                <td className="action-icons">
                  <button
                    aria-label="Delete user"
                    onClick={() => handleDeleteClick(user)}
                  >
                    <DeleteIcon className="delete-icon" />
                  </button>
                  <button
                    aria-label="Edit user"
                    onClick={() => {
                      setUserToEdit(user);
                      setShowEditUserModal(true);
                    }}
                  >
                    <EditIcon className="edit-icon" />
                  </button>
                  <button aria-label="View user">
                    <ViewIcon className="view-icon" />
                  </button>
                </td>
              </tr>
            ))}
        </tbody>
      </Table>

      {/*  Delete User Modal */}
      {userToDelete && (
        <DeleteUserComp
          handleClose={() => setShowDeleteModal(false)}
          handleDelete={handleConfirmDelete}
          show={showDeleteModal}
          userName={userToDelete.name}
        />
      )}
      {/*  Edit User Modal */}
      <EditUser
        show={showEditUserModal}
        user={userToEdit} // pass selected user here
        onClose={() => setShowEditUserModal(false)}
        onSubmit={handleSubmit}
      />

      {/*  Toast Notification */}
      <Toast
        message={toast.message}
        show={toast.show}
        type={toast.type}
        onClose={() => setToast({ show: false, message: '', type: '' })}
      />
    </>
  );
};

UserTable.propTypes = {
  users: PropTypes.arrayOf(PropTypes.object).isRequired,
  selectedUsers: PropTypes.arrayOf(PropTypes.number).isRequired,
  selectAll: PropTypes.bool.isRequired,
  toggleSelectAll: PropTypes.func.isRequired,
  toggleUserSelect: PropTypes.func.isRequired,
  onUserDeleted: PropTypes.func,
  setLoading: PropTypes.func.isRequired,
};

export default UserTable;
