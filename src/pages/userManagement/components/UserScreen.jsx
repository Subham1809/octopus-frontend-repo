import PropTypes from 'prop-types';
import React, { useState, useEffect } from 'react';

import UserHeader from './UserHeader.jsx';
import UserPagination from './UserPagination.jsx';
import UserTable from './UserTable.jsx';
import './UserScreen.css';
import Loader from '../../../components/loader/Loader.jsx';
import Toast from '../../../components/toast/Toast.jsx';
import {
  logUIEvent,
  logUIError,
  generateCorrelationId,
} from '../../../telemetry/index.js';

const UserScreen = ({ setChatUserEmail, setPreviewUser }) => {
  const [users, setUsers] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]); // Now tracking emails instead of ids
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');

  const [filters, setFilters] = useState({
    status: '',
    role: '',
    businessUnit: '',
  });
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'success',
    duration: 3000,
  });
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
  };
  const rowsPerPage = 10;

  // Function to fetch users from the API
  const fetchUsers = async () => {
    let correlationId = generateCorrelationId(); // Default to generating a new correlationId
    const user = JSON.parse(localStorage.getItem('user'));
    const email = user?.username; // Get email from user in local storage
    const token = user?.backendToken;
    setLoading(true);

    try {
      // Log the request API call
      logUIEvent(
        `${correlationId} | ${email} | FE | fetching users | /api/users` // Adding the log type "fetching users"
      );

      // Make the API request
      const response = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/users`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-correlation-id': correlationId, // Pass correlation ID in request headers
          },
        }
      );

      // Get the correlationId from the response header, or use the one created above
      correlationId = response.headers.get('x-correlation-id') || correlationId;

      if (!response.ok) {
        throw new Error('Failed to fetch users');
      }

      const data = await response.json();

      const sortedUsers = [...data.data].sort(
        (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
      );

      setUsers(sortedUsers);

      // Log the response with the API endpoint and data
      logUIEvent(
        `${correlationId} | ${email} | FE | user API response | /api/users | ${JSON.stringify(data)}` // Adding log type "user API response"
      );
    } catch (error) {
      // Log the error that occurred
      logUIError(
        `${correlationId} | ${email} | FE | user API error | /api/users | Error: ${error.message}` // Adding log type "user API error"
      );

      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleApplyUserFilters = (newFilters) => {
    setFilters(newFilters);
  };

  // Filter users based on search query and filters
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      !filters.status ||
      u.status?.toLowerCase() === filters.status.toLowerCase();
    const matchesRole =
      !filters.role || u.role?.toLowerCase() === filters.role.toLowerCase();
    const userUnits =
      u.userBusinessUnits?.map((bu) => bu.sharepointConfig?.name) || [];
    let matchesBusiness = true;

    if (filters.businessUnit) {
      matchesBusiness =
        filters.businessUnit === 'POSH/PCL'
          ? userUnits.includes('POSH') && userUnits.includes('PCL')
          : userUnits.includes(filters.businessUnit);
    }

    return matchesSearch && matchesStatus && matchesRole && matchesBusiness;
  });

  const totalPages = Math.ceil(filteredUsers.length / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginatedUsers = filteredUsers.slice(
    startIndex,
    startIndex + rowsPerPage
  );

  useEffect(() => {
    // Only update selected users when currentPage or paginatedUsers change
    const pageEmails = new Set(paginatedUsers.map((u) => u.email)); // Use email instead of id

    setSelectedUsers((prevSelected) => {
      const newSelected = prevSelected.filter((email) => pageEmails.has(email));

      if (newSelected.length === prevSelected.length) {
        return prevSelected;
      }

      return newSelected;
    });
  }, [currentPage, paginatedUsers]);

  useEffect(() => {
    setCurrentPage(1);
    setSelectedUsers([]);
  }, [searchQuery, filters]);
  // Calculate select-all status based on the current page selection
  const selectAllStatus = paginatedUsers.every(
    (u) => selectedUsers.includes(u.email) // Use email instead of id
  );

  // Toggle individual user selection
  const toggleUserSelect = (email) => {
    setSelectedUsers((prev) => {
      return prev.includes(email)
        ? prev.filter((uid) => uid !== email)
        : [...prev, email];
    });
  };

  // Toggle select/deselect all users on the current page
  const toggleSelectAll = () => {
    const newState = !selectAllStatus;
    const currentPageEmails = new Set(paginatedUsers.map((u) => u.email)); // Use email instead of id

    setSelectedUsers((prev) => {
      const updatedSelected = newState
        ? [...new Set([...prev, ...currentPageEmails])]
        : [];

      if (updatedSelected.length === prev.length) {
        return prev;
      }

      return updatedSelected;
    });
  };

  const handleExport = async (dates) => {
    if (!dates.fromDate || !dates.toDate) {
      showToast('Please select both from and to dates', 'info');
      return;
    }

    if (selectedUsers.length === 0) {
      showToast('Please select at least one user', 'info');

      return;
    }

    let correlationId = generateCorrelationId();
    const user = JSON.parse(localStorage.getItem('user'));
    const email = user?.username;
    const token = user?.backendToken;
    setLoading(true);

    logUIEvent(
      `${correlationId} | ${email} | FE | exporting chat history | /api/chat/export`
    );

    try {
      const response = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/chat/export`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-correlation-id': correlationId,
          },
          body: JSON.stringify({
            fromDate: dates.fromDate,
            toDate: dates.toDate,
            emails: selectedUsers,
          }),
        }
      );

      correlationId = response.headers.get('x-correlation-id') || correlationId;

      if (!response.ok) {
        throw new Error('Failed to export chat history');
      }

      const data = await response.json();
      showToast('export chat history successful', 'success');

      logUIEvent(
        `${correlationId} | ${email} | FE | export chat history API success | /api/chat/export | ${JSON.stringify(
          data
        )}`
      );

      if (!data.status || !data.downloadLink) {
        showToast(
          `${data.message || 'No chat history available for the selected users.'}`,
          'info'
        );

        return;
      }

      const downloadUrl = data.downloadLink;
      const fileName = data.fileName || 'chat_history.xlsx';

      // Create a hidden iframe to force download without preview
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = downloadUrl;

      document.body.append(iframe);

      // Fallback via <a download> (for Firefox)
      setTimeout(() => {
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.setAttribute('download', fileName);
        document.body.append(link);
        link.click();
        link.remove();
      }, 500);

      showToast('Chat history exported successfully', 'success');
    } catch (error) {
      logUIError(
        `${correlationId} | ${email} | FE | export chat history API error | /api/chat/export | Error: ${error.message}`
      );

      console.error('Error exporting chat history:', error);
      showToast('Failed to export chat history. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };
  const refreshUsersAfterDelete = async () => {
    await fetchUsers();
    setCurrentPage(1);
  };
  return (
    <>
      <div className="user-table-container">
        {loading && <Loader />}
        <UserHeader
          filters={filters}
          handleExport={handleExport}
          refreshUsers={fetchUsers}
          searchQuery={searchQuery}
          selectedUsers={selectedUsers}
          setSearchQuery={setSearchQuery}
          showToastOut={showToast}
          onApplyFilters={handleApplyUserFilters}
        />

        <UserTable
          selectAll={selectAllStatus}
          selectedUsers={selectedUsers}
          setLoading={setLoading}
          toggleSelectAll={toggleSelectAll}
          toggleUserSelect={toggleUserSelect}
          users={paginatedUsers}
          onUsersListChange={refreshUsersAfterDelete}
          onViewUser={(userObj) => {
            setChatUserEmail(userObj.email); // keep old developer’s flow working
            setPreviewUser(userObj); // our new preview mode
          }}
        />

        <UserPagination
          currentPage={currentPage}
          setCurrentPage={setCurrentPage}
          totalPages={totalPages}
        />
      </div>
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

UserScreen.propTypes = {
  setChatUserEmail: PropTypes.func.isRequired,
  setPreviewUser: PropTypes.func.isRequired,
};

export default UserScreen;
