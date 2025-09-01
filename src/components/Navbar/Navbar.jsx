import React from 'react';
import './Navbar.css';
import KuokWhiteLogo from '../../assets/KuokWhiteLogo.png';
export default function Navbar() {
  return (
    <div className="navbar">
      <div className="navbar-left">
        <img src={KuokWhiteLogo} alt="logo" className="logo" />
      </div>
    </div>
  );
}
