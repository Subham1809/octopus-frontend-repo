import React from 'react';

import './Navbar.css';
import KuokWhiteLogo from '../../assets/KuokWhiteLogo.png';
import UserInfo from '../userInfo/UserInfo.jsx';

export default function Navbar() {
  return (
    <div className="chatWindow_NavbarContainer">
      <div className="chatWindow_NavbarInnerContainer">
        <div className="navbarInner_LeftDivLogoContainer">
          <img alt="logo" className="logo" src={KuokWhiteLogo} />
        </div>
        <div className="navbarInner_RightDivUserInfoContainer">
          <UserInfo showWelcome avatarPosition="left" name="Michael" />
        </div>
      </div>
    </div>
  );
}
