import React, { useState, useEffect } from 'react';
import Tabs from 'react-bootstrap/Tabs';
import Tab from 'react-bootstrap/Tab';
import KuokWhiteLogo from '../../assets/KuokWhiteLogo.png';
import UserInfo from '../userInfo/UserInfo.jsx';
// import Chatbot from '../chatbot/Chatbot.jsx';
import Chatbot from '../../pages/chatbot/chatbot.jsx';
import UserManagement from '../../pages/userManagement/UserManagement.jsx';
import BotConfiguration from '../../pages/botConfiguration/BotConfiguration.jsx';
import SharePointConfiguration from '../../pages/sharePointConfig/SharePointConfiguration.jsx';
import { getUser } from '../../utils/auth.js';
import './Navbar.css';

export default function Navbar() {
  const [activeKey, setActiveKey] = useState('chatbot');
  const [userRole, setUserRole] = useState('user');

  useEffect(() => {
    const user = getUser();
    if (user?.role) setUserRole(user.role.toLowerCase());
  }, []);

  const isAdmin = userRole === 'business_admin' || userRole === 'super_admin';

  return (
    <>
      <div className="chatWindow_NavbarContainer">
        <div className="chatWindow_NavbarInnerContainer">
          {/* Logo */}
          <div className="navbarInner_LeftDivLogoContainer">
            <img alt="logo" className="logo" src={KuokWhiteLogo} />
          </div>

          {/* Tabs (only for admin) */}
          {isAdmin && (
            <div className="navbarInner_CenterDivTabsContainer">
              <Tabs
                id="navbar-tabs"
                activeKey={activeKey}
                onSelect={(k) => setActiveKey(k)}
                className="navbarTabs"
              >
                <Tab eventKey="chatbot" title="Chatbot" />
                <Tab eventKey="userManagement" title="User Management" />
                <Tab eventKey="botConfig" title="Bot Configuration" />
                {/* Show SharePoint tab only for super_admin */}
                {userRole === 'super_admin' && (
                  <Tab eventKey="sharepoint" title="SharePoint Configuration" />
                )}
              </Tabs>
            </div>
          )}

          {/* User info */}
          <div className="navbarInner_RightDivUserInfoContainer">
            <UserInfo showWelcome avatarPosition="right" />
          </div>
        </div>
      </div>

      {/* Render tab content separately */}
      <div className="navbar-content">
        {activeKey === 'chatbot' && <Chatbot />}
        {isAdmin && activeKey === 'userManagement' && <UserManagement />}
        {isAdmin && activeKey === 'botConfig' && <BotConfiguration />}
        {isAdmin && activeKey === 'sharepoint' && <SharePointConfiguration />}
        {!isAdmin && <Chatbot />}
      </div>
    </>
  );
}
