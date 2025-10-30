import React, { useState, useEffect } from 'react'; // added useEffect

import UserHeader from './UserHeader.jsx';
import UserPagination from './UserPagination.jsx';
import UserTable from './UserTable.jsx';

import './UserScreen.css';
import { getAuthToken } from '../../../utils/auth.js';

const ROLE_SUPER_ADMIN = 'Super Admin';
const ROLE_BUSINESS_ADMIN = 'Business Admin';
const ROLE_BOT_USER = 'Bot User';

const STATUS_ACTIVE = 'Active';
const STATUS_INACTIVE = 'Inactive';

const UserScreen = () => {
  const [users, setUsers] = useState([]); // changed to allow API data

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        // ...

        const user = JSON.parse(localStorage.getItem('user'));
        const token = user?.backendToken;

        console.log(token, 'token');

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
        console.log('dataa', data.data);

        // setUsers(data || []);
      } catch (error) {
        console.error('Error fetching users:', error);
      }
    };

    fetchUsers();
  }, []); // run once on mount

  const [selectedUsers, setSelectedUsers] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const rowsPerPage = 10;
  const totalPages = Math.ceil(users.length / rowsPerPage);

  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    status: '',
    role: '',
    businessUnit: '',
  });
  const handleApplyUserFilters = (newFilters) => {
    setFilters(newFilters);
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch = u.name
      ?.toLowerCase()
      .includes(searchQuery.toLowerCase());

    const matchesStatus =
      !filters.status ||
      u.status?.toLowerCase() === filters.status.toLowerCase();

    const matchesRole =
      !filters.role || u.role?.toLowerCase() === filters.role.toLowerCase();

    const matchesBusiness =
      !filters.businessUnit ||
      (filters.businessUnit === 'POSH/PCL'
        ? u.business?.includes('POSH') && u.business?.includes('PCL')
        : u.business?.includes(filters.businessUnit));

    return matchesSearch && matchesStatus && matchesRole && matchesBusiness;
  });

  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginatedUsers = filteredUsers.slice(
    startIndex,
    startIndex + rowsPerPage
  );

  const toggleSelectAll = () => {
    if (selectAll) {
      setSelectedUsers([]);
    } else {
      setSelectedUsers(filteredUsers.map((u) => u.id));
    }
    setSelectAll(!selectAll);
  };

  const toggleUserSelect = (id) => {
    if (selectedUsers.includes(id)) {
      setSelectedUsers(selectedUsers.filter((uid) => uid !== id));
    } else {
      setSelectedUsers([...selectedUsers, id]);
    }
  };

  return (
    <div className="user-table-container">
      <UserHeader
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        filters={filters}
        onApplyFilters={handleApplyUserFilters}
      />

      <UserTable
        users={paginatedUsers}
        selectedUsers={selectedUsers}
        selectAll={selectAll}
        toggleSelectAll={toggleSelectAll}
        toggleUserSelect={toggleUserSelect}
      />

      <UserPagination
        currentPage={currentPage}
        totalPages={totalPages}
        setCurrentPage={setCurrentPage}
      />
    </div>
  );
};

export default UserScreen;
