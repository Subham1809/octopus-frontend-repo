import React, { useState } from 'react';

import UserHeader from './UserHeader.jsx';
import UserPagination from './UserPagination.jsx';
import UserTable from './UserTable.jsx';

import './UserScreen.css';

const ROLE_SUPER_ADMIN = 'Super Admin';
const ROLE_BUSINESS_ADMIN = 'Business Admin';
const ROLE_BOT_USER = 'Bot User';

const STATUS_ACTIVE = 'Active';
const STATUS_INACTIVE = 'Inactive';

const UserScreen = () => {
  const [users] = useState([
    {
      id: 1,
      name: 'Russell Dianne',
      email: 'russell.dianne@example.com',
      role: ROLE_SUPER_ADMIN,
      business: ['POSH', 'PCL'], // now an array
      status: STATUS_ACTIVE,
      avatar: 'https://i.pravatar.cc/40?img=1',
    },
    {
      id: 2,
      name: 'Jenny Wilson',
      email: 'jenny.wilson@example.com',
      role: ROLE_SUPER_ADMIN,
      business: ['POSH', 'PCL'],
      status: STATUS_ACTIVE,
      avatar: 'https://i.pravatar.cc/40?img=2',
    },
    {
      id: 3,
      name: 'Jane Cooper',
      email: 'jane.cooper@example.com',
      role: ROLE_BUSINESS_ADMIN,
      business: ['POSH'],
      status: STATUS_ACTIVE,
      avatar: 'https://i.pravatar.cc/40?img=3',
    },
    {
      id: 4,
      name: 'Jerome Bell',
      email: 'jerome.bell@example.com',
      role: ROLE_SUPER_ADMIN,
      business: ['POSH', 'PCL'],
      status: STATUS_ACTIVE,
      avatar: 'https://i.pravatar.cc/40?img=4',
    },
    {
      id: 5,
      name: 'Wade Warren',
      email: 'wade.warren@example.com',
      role: ROLE_SUPER_ADMIN,
      business: ['POSH', 'PCL'],
      status: STATUS_ACTIVE,
      avatar: 'https://i.pravatar.cc/40?img=5',
    },
    {
      id: 6,
      name: 'Kristin Watson',
      email: 'kristin.watson@example.com',
      role: ROLE_BOT_USER,
      business: ['PCL'],
      status: STATUS_ACTIVE,
      avatar: 'https://i.pravatar.cc/40?img=6',
    },
    {
      id: 7,
      name: 'Guy Hawkins',
      email: 'guy.hawkins@example.com',
      role: ROLE_SUPER_ADMIN,
      business: ['POSH', 'PCL'],
      status: STATUS_ACTIVE,
      avatar: 'https://i.pravatar.cc/40?img=7',
    },
    {
      id: 8,
      name: 'Ralph Edwards',
      email: 'ralph.edwards@example.com',
      role: ROLE_SUPER_ADMIN,
      business: ['POSH', 'PCL'],
      status: STATUS_ACTIVE,
      avatar: 'https://i.pravatar.cc/40?img=8',
    },
    {
      id: 9,
      name: 'Dianne Russell',
      email: 'dianne.russell@example.com',
      role: ROLE_BOT_USER,
      business: ['PCL'],
      status: STATUS_INACTIVE,
      avatar: 'https://i.pravatar.cc/40?img=9',
    },
    {
      id: 10,
      name: 'Michael Russell',
      email: 'michael.russell@example.com',
      role: ROLE_SUPER_ADMIN,
      business: ['POSH', 'PCL'],
      status: STATUS_ACTIVE,
      avatar: 'https://i.pravatar.cc/40?img=10',
    },
    {
      id: 11,
      name: 'Dianne Ross',
      email: 'dianne.ross@example.com',
      role: ROLE_BOT_USER,
      business: ['PCL'],
      status: STATUS_INACTIVE,
      avatar: 'https://i.pravatar.cc/40?img=11',
    },
  ]);

  const [selectedUsers, setSelectedUsers] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  // NEW: control rows per page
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
      .toLowerCase()
      .includes(searchQuery.toLowerCase());

    const matchesStatus =
      !filters.status ||
      u.status.toLowerCase() === filters.status.toLowerCase();

    const matchesRole =
      !filters.role || u.role.toLowerCase() === filters.role.toLowerCase();

    const matchesBusiness =
      !filters.businessUnit ||
      (filters.businessUnit === 'POSH/PCL'
        ? u.business.includes('POSH') && u.business.includes('PCL')
        : u.business.includes(filters.businessUnit));

    return matchesSearch && matchesStatus && matchesRole && matchesBusiness;
  });

  // Slice only the rows for the current page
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

      {/* Pass paginated users only */}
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
