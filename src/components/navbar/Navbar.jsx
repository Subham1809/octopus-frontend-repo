import React, { useState, useEffect } from 'react';
import Tab from 'react-bootstrap/Tab';
import Tabs from 'react-bootstrap/Tabs';

import KuokWhiteLogo from '../../assets/KuokWhiteLogo.png';
import BotConfiguration from '../../pages/botConfiguration/BotConfiguration.jsx';
import Chatbot from '../../pages/chatbot/chatbot.jsx';
import SharePointConfiguration from '../../pages/sharePointConfig/SharePointConfiguration.jsx';
import UserManagement from '../../pages/userManagement/UserManagement.jsx';
import { getUser } from '../../utils/auth.js';
import UserInfo from '../userInfo/UserInfo.jsx';
import './Navbar.css';

export default function Navbar() {
  const [activeKey, setActiveKey] = useState('chatbot');
  const [chatUserEmail, setChatUserEmail] = useState(null);
  const [previewUser, setPreviewUser] = useState(null);
  const [userRole, setUserRole] = useState('user');

  useEffect(() => {
    const user = getUser();
    if (user?.role) {
      setUserRole(user.role.toLowerCase());
    }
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
                activeKey={activeKey}
                className="navbarTabs"
                id="navbar-tabs"
                onSelect={(k) => {
                  setActiveKey(k);
                  if (k !== 'userManagement') {
                    setPreviewUser(null);
                    setChatUserEmail(null);
                  }
                }}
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
        {isAdmin ? (
          <>
            {activeKey === 'chatbot' && (
              // Chatbot tab → normal chatbot (no forced user preview)
              <Chatbot
                chatUserEmail={null}
                previewUser={previewUser}
                setPreviewUser={setPreviewUser}
              />
            )}

            {activeKey === 'userManagement' && (
              // Pass both value + setter so UserManagement can embed Chatbot
              <UserManagement
                chatUserEmail={chatUserEmail}
                setChatUserEmail={setChatUserEmail}
                previewUser={previewUser}
                setPreviewUser={setPreviewUser}
              />
            )}

            {activeKey === 'botConfig' && <BotConfiguration />}

            {activeKey === 'sharepoint' && userRole === 'super_admin' && (
              <SharePointConfiguration />
            )}
          </>
        ) : (
          <Chatbot
            chatUserEmail={null}
            previewUser={previewUser}
            setPreviewUser={setPreviewUser}
          />
        )}
      </div>
    </>
  );
}
