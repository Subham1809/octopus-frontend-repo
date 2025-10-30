// 📂 UserTable.jsx
import PropTypes from 'prop-types';
import React, { useState } from 'react';
import { Form, Table } from 'react-bootstrap';

//  Import your delete modal
import DeleteUserComp from './DeleteUserComp.jsx';
//  Import Toast
import EditUser from './EditUser.jsx';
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
  const handleConfirmDelete = () => {
    if (userToDelete) {
      // Later: call API to delete user here
      showToast(`User "${userToDelete.name}" deleted successfully`, 'success');
    }
    setShowDeleteModal(false);
    setUserToDelete(null);
  };

  return (
    <>
      <Table striped responsive variant="dark" className="user-table">
        <thead>
          <tr>
            <th>
              <Form.Check
                type="checkbox"
                checked={selectAll}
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
              <tr key={user.id} className={idx % 2 === 0 ? 'alt-row' : ''}>
                <td>
                  <Form.Check
                    type="checkbox"
                    checked={selectedUsers.includes(user.id)}
                    onChange={() => toggleUserSelect(user.id)}
                  />
                </td>
                <td className="d-flex align-items-center">
                  <img
                    src={user.avatar || '/default-avatar.png'}
                    alt={user.name}
                    className="userManagement_UserTable_Avatar"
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
                    onClick={() => handleDeleteClick(user)}
                    aria-label="Delete user"
                  >
                    <DeleteIcon className="delete-icon" />
                  </button>
                  <button
                    onClick={() => {
                      setUserToEdit(user);
                      setShowEditUserModal(true);
                    }}
                    aria-label="Edit user"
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
          show={showDeleteModal}
          handleClose={() => setShowDeleteModal(false)}
          handleDelete={handleConfirmDelete}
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
        show={toast.show}
        message={toast.message}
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
};

export default UserTable;
