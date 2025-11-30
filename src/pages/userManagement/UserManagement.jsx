import PropTypes from 'prop-types';
import React from 'react';

import UserScreen from './components/UserScreen.jsx';

const UserManagement = ({ setChatUserEmail }) => {
  return (
    <div className="chat-wrapper">
      <UserScreen setChatUserEmail={setChatUserEmail} />
    </div>
  );
};

UserManagement.propTypes = {
  setChatUserEmail: PropTypes.func.isRequired,
};

export default UserManagement;
