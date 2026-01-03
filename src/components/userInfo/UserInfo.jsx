import { useMsal } from '@azure/msal-react';
import PropTypes from 'prop-types';
import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';

import logoutIcon from '../../assets/LogoutButton.png';
import avatarPlaceholder from '../../assets/UserImage.png';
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

  const avatarRef = useRef(null); // ref for whole clickable user section
  const dropdownRef = useRef(null); // ref for dropdown portal

  // Toggle dropdown
  const toggleDropdown = () => {
    setIsOpen((prev) => !prev);
  };

  // Logout handler clears storage and triggers MSAL logout
  const handleLogout = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('loggedOut', 'true');

      if (instance) {
        instance.logoutRedirect({
          postLogoutRedirectUri: `${globalThis.location.origin}/login`,
        });
      }
    } catch (error) {
      console.error('Logout failed', error);
    }
  };

  // Load user data from storage on component mount
  useEffect(() => {
    const updateUserData = () => {
      const user = getUser();
      if (user) {
        setUserData({
          name: user.name || 'N/A',
          email: user.username || 'N/A',
          avatar:
            user.avatar && user.avatar.trim() !== ''
              ? user.avatar
              : avatarPlaceholder,
        });
      }
    };

    // Run once on mount
    updateUserData();

    // listen to custom event for updates
    globalThis.addEventListener('userUpdated', updateUserData);

    return () => {
      globalThis.removeEventListener('userUpdated', updateUserData);
    };
  }, []);

  // Close dropdown when clicking outside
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

  // Dropdown portal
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
            </div>
          </div>

          <button
            className="user-info-logout"
            type="button"
            onClick={handleLogout}
          >
            <img alt="Logout" className="logout-icon" src={logoutIcon} />
            <span>Log Out</span>
          </button>
        </div>,
        document.body
      )
    : null;

  return (
    <div
      className={`user-info-wrapper ${avatarPosition}`}
      ref={avatarRef}
      role="button"
      tabIndex={0}
      onClick={toggleDropdown}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          toggleDropdown();
        }
      }}
    >
      <div className="user-info-text">
        {showWelcome && <span className="user-info-welcome">Welcome Back</span>}
        <span className="user-info-name">{userData.name}</span>
      </div>

      <div className="user-info-avatar-wrapper">
        <div
          className={`user-info-avatar ${isOpen ? 'open' : ''}`}
          style={{
            backgroundImage: `url(${userData.avatar})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />

        {/* Arrow indicator */}
        {/* <span className={`user-info-arrow ${isOpen ? 'open' : ''}`} /> */}
        <span className="user-info-arrow">
          <svg
            aria-hidden="true"
            className={`user-info-arrow-icon ${isOpen ? 'open' : ''}`}
            fill="none"
            height="16"
            viewBox="0 0 24 24"
            width="16"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M6 9L12 15L18 9"
              stroke="#ffffff"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
            />
          </svg>
        </span>
      </div>

      {dropdown}
    </div>
  );
};

UserInfo.propTypes = {
  showWelcome: PropTypes.bool,
  avatarPosition: PropTypes.oneOf(['left', 'right']),
};

UserInfo.defaultProps = {
  showWelcome: false,
  avatarPosition: 'right',
};

export default UserInfo;
