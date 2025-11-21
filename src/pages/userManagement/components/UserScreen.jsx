import React, { useState, useEffect } from 'react';

import UserHeader from './UserHeader.jsx';
import UserPagination from './UserPagination.jsx';
import UserTable from './UserTable.jsx';
import './UserScreen.css';
import {
  logUIEvent,
  logUIError,
  generateCorrelationId,
} from '../../../telemetry/index.js';

const UserScreen = () => {
  const [users, setUsers] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    status: '',
    role: '',
    businessUnit: '',
  });
  const [loading, setLoading] = useState(false);

  const rowsPerPage = 10;

  // Fetch users from the API
  const fetchUsers = async () => {
    const correlationId = generateCorrelationId();

    try {
      logUIEvent('FetchUsers_RequestSent', {
        correlationId,
        requestPath: '/api/users',
      });

      const user = JSON.parse(localStorage.getItem('user'));
      const token = user?.backendToken;

      const response = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/users`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-correlation-id': correlationId,
          },
        }
      );

      if (!response.ok) {
        throw new Error('Failed to fetch users');
      }

      const data = await response.json();

      const sortedUsers = [...data.data].sort(
        (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
      );

      setUsers(sortedUsers);

      logUIEvent('FetchUsers_ResponseReceived', {
        correlationId,
        httpStatusCode: response.status,
        usersCount: data.data?.length || 0,
      });
    } catch (error) {
      logUIError(error, { correlationId, requestPath: '/api/users' });
      console.error('Error fetching users:', error);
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
    const matchesSearch = u.name
      ?.toLowerCase()
      .includes(searchQuery.toLowerCase());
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
    const pageIds = new Set(paginatedUsers.map((u) => u.id));

    // Only update selectedUsers if there's a change
    setSelectedUsers((prevSelected) => {
      const newSelected = prevSelected.filter((id) => pageIds.has(id));

      // If there's no change, don't update the state
      if (newSelected.length === prevSelected.length) {
        return prevSelected;
      }

      return newSelected;
    });
  }, [currentPage, paginatedUsers]); // Only re-run when these dependencies change

  // Calculate select-all status based on the current page selection
  const selectAllStatus = paginatedUsers.every((u) =>
    selectedUsers.includes(u.id)
  );

  // Toggle individual user selection
  const toggleUserSelect = (id) => {
    setSelectedUsers((prev) => {
      return prev.includes(id)
        ? prev.filter((uid) => uid !== id)
        : [...prev, id];
    });
  };

  // Toggle select/deselect all users on the current page
  const toggleSelectAll = () => {
    const newState = !selectAllStatus; // This is the new state for selectAll.
    const currentPageIds = new Set(paginatedUsers.map((u) => u.id));

    // Only update selected users if there's a change
    setSelectedUsers((prev) => {
      const updatedSelected = newState
        ? [...new Set([...prev, ...currentPageIds])]
        : [];

      // If the state is the same, avoid unnecessary updates
      if (updatedSelected.length === prev.length) {
        return prev;
      }

      return updatedSelected;
    });
  };

  return (
    <div className="user-table-container">
      {loading && (
        <div className="loader-overlay">
          <div className="loader" />
        </div>
      )}
      <UserHeader
        filters={filters}
        refreshUsers={fetchUsers}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onApplyFilters={handleApplyUserFilters}
      />

      <UserTable
        selectAll={selectAllStatus}
        selectedUsers={selectedUsers}
        setLoading={setLoading}
        toggleSelectAll={toggleSelectAll}
        toggleUserSelect={toggleUserSelect}
        users={paginatedUsers}
        onUsersListChange={fetchUsers}
      />

      <UserPagination
        currentPage={currentPage}
        setCurrentPage={setCurrentPage}
        totalPages={totalPages}
      />
    </div>
  );
};

export default UserScreen;
