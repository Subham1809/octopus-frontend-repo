import React, { useState, useEffect } from 'react';

import UserHeader from './UserHeader.jsx';
import UserPagination from './UserPagination.jsx';
import UserTable from './UserTable.jsx';
import './UserScreen.css';

const UserScreen = () => {
  const [users, setUsers] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    status: '',
    role: '',
    businessUnit: '',
  });
  const [loading, setLoading] = useState(false);

  const rowsPerPage = 10;
  const handleUserDeleted = (deletedUserId) => {
    setUsers((prevUsers) =>
      prevUsers.filter((user) => user.id !== deletedUserId)
    );
  };

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const user = JSON.parse(localStorage.getItem('user'));
        const token = user?.backendToken;

        const response = await fetch(
          `${process.env.REACT_APP_API_BASE_URL}/api/users`,
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!response.ok) {
          throw new Error('Failed to fetch users');
        }
        const data = await response.json();
        setUsers(data.data);
      } catch (error) {
        console.error('Error fetching users:', error);
      }
    };

    fetchUsers();
  }, []);

  const handleApplyUserFilters = (newFilters) => {
    setFilters(newFilters);
  };

  // ---------------- FILTER LOGIC ----------------
  const filteredUsers = users.filter((u) => {
    const matchesSearch = u.name
      ?.toLowerCase()
      .includes(searchQuery.toLowerCase());

    const matchesStatus =
      !filters.status ||
      u.status?.toLowerCase() === filters.status.toLowerCase();

    const matchesRole =
      !filters.role || u.role?.toLowerCase() === filters.role.toLowerCase();

    // Extract user business units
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

  // ---------------- PAGINATION ----------------
  const totalPages = Math.ceil(filteredUsers.length / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginatedUsers = filteredUsers.slice(
    startIndex,
    startIndex + rowsPerPage
  );

  // ---------------- SELECTION ----------------
  const toggleSelectAll = () => {
    setSelectedUsers(selectAll ? [] : filteredUsers.map((u) => u.id));
    setSelectAll(!selectAll);
  };

  const toggleUserSelect = (id) => {
    setSelectedUsers((prev) =>
      prev.includes(id) ? prev.filter((uid) => uid !== id) : [...prev, id]
    );
  };

  // ---------------- RENDER ----------------
  return (
    <div className="user-table-container">
      {loading && (
        <div className="loader-overlay">
          <div className="loader" />
        </div>
      )}
      <UserHeader
        filters={filters}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onApplyFilters={handleApplyUserFilters}
      />

      <UserTable
        selectAll={selectAll}
        selectedUsers={selectedUsers}
        toggleSelectAll={toggleSelectAll}
        toggleUserSelect={toggleUserSelect}
        users={paginatedUsers}
        onUserDeleted={handleUserDeleted}
        setLoading={setLoading}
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
