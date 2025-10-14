import { useMsal } from '@azure/msal-react';
import PropTypes from 'prop-types';
import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';

import avatarPlaceholder from '../../assets/BotAvatar.png';
import logoutIcon from '../../assets/LogoutButton.png';
import { getUser } from '../../utils/auth.js';

import './UserInfo.css';

const UserInfo = ({ showWelcome, avatarPosition }) => {
  const { instance } = useMsal(); // MSAL instance for authentication
  const [isOpen, setIsOpen] = useState(false); // dropdown open state
  const [userData, setUserData] = useState({
    name: '',
    email: '',
    role: '',
    avatar: avatarPlaceholder,
  }); // store user details
  const avatarRef = useRef(null); // ref for avatar element
  const dropdownRef = useRef(null); // ref for dropdown portal

  const toggleDropdown = () => setIsOpen(!isOpen); // toggle dropdown visibility

  // Logout handler clears storage and triggers MSAL logout
  const handleLogout = () => {
    try {
      localStorage.clear(); // remove local storage data
      sessionStorage.clear(); // remove session storage data
      localStorage.setItem('loggedOut', 'true'); // flag to prevent auto-login
      if (instance) {
        instance.logoutRedirect({
          postLogoutRedirectUri: `${window.location.origin}/login`, // redirect to login screen
        });
      }
    } catch (error) {
      console.error('Logout failed', error); // log any logout errors
    }
  };

  // Load user data from storage on component mount
  useEffect(() => {
    const user = getUser();
    if (user) {
      setUserData({
        name: user.name || 'N/A',
        email: user.username || 'N/A',
        // role: user.role || 'Associate',
        avatar: user.avatar || avatarPlaceholder,
      });
    }
  }, []);

  // Close dropdown when clicking outside avatar or dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        avatarRef.current &&
        !avatarRef.current.contains(e.target) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Dropdown portal renders dropdown outside main DOM hierarchy
  const dropdown = isOpen
    ? ReactDOM.createPortal(
        <div
          className="user-info-dropdown-portal"
          ref={dropdownRef}
          style={{ zIndex: 9999 }}
        >
          <div className="user-info-dropdown-header">
            <div
              className="user-info-dropdown-avatar"
              style={{ backgroundImage: `url(${userData.avatar})` }}
            />
            <div className="user-info-dropdown-text">
              <span className="user-info-dropdown-name">{userData.name}</span>
              <span className="user-info-dropdown-email">{userData.email}</span>
              {/* <span className="user-info-dropdown-role">{userData.role}</span> */}
            </div>
          </div>
          <button className="user-info-logout" onClick={handleLogout}>
            <img alt="Logout" className="logout-icon" src={logoutIcon} />
            Log Out
          </button>
        </div>,
        document.body
      )
    : null;

  return (
    <div className={`user-info-wrapper ${avatarPosition}`} ref={avatarRef}>
      <div className={`user-info-text ${avatarPosition}`}>
        {showWelcome && <span className="user-info-welcome">Welcome Back</span>}
        <span className="user-info-name">{userData.name}</span>
      </div>
      <div
        className={`user-info-avatar ${isOpen ? 'open' : ''}`}
        role="button"
        style={{ backgroundImage: `url(${userData.avatar})` }}
        tabIndex={0}
        onClick={toggleDropdown}
        onKeyDown={(e) => {
          if (['Enter', ' '].includes(e.key)) {
            toggleDropdown(); // toggle dropdown with keyboard
          }
        }}
      />
      {dropdown} {/* render dropdown portal if open */}
    </div>
  );
};

UserInfo.propTypes = {
  showWelcome: PropTypes.bool, // flag to show welcome message
  avatarPosition: PropTypes.oneOf(['left', 'right']), // position of avatar
};

UserInfo.defaultProps = {
  showWelcome: false,
  avatarPosition: 'right',
};

export default UserInfo;
