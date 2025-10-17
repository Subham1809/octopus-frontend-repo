import PropTypes from 'prop-types';
import React from 'react';
import './WelcomeScreen.css';

export default function WelcomeScreen({ isTemporary }) {
  if (isTemporary) {
    // 🧩 Temporary Chat GPT-like intro
    return (
      <div className="welcome-container">
        <img alt="bot" className="welcome-logo" src="/logo.png" />
        <h2>Hi there! I’m Kaiva Octopus Bot</h2>
        <h3>Temporary Chat</h3>
        <p className="welcome-desc">
          You’re in a temporary chat. Messages here won’t be saved. When you
          close this window, your conversation will disappear.
        </p>
        {/* <div className="prompt-card-wrapper">
          <div className="prompt-card">
            How can I confirm correction functioning of QMD in Peregrine Pacific
            Manual
          </div>
          <div className="prompt-card">
            How to correct the difference in heading on TM-42 and magnetic
            compass look in Peregrine Pacific Manual
          </div>
          <div className="prompt-card">
            What is the procedure for filling oil in chamber 2 for Sandpiper
            Pacific Manual
          </div>
        </div> */}
      </div>
    );
  }

  return (
    <div className="welcome-container">
      <img alt="bot" className="welcome-logo" src="/logo.png" />
      <h2>Hi there! I’m Kaiva Octopus Bot</h2>
      <p className="welcome-desc">
        I’m your AI assistant from KUOK, here to help you with queries related
        to vessels in the PCL and POSH fleet — including Peregrine Pacific,
        Sandpiper Pacific, POSH Elegance, POSH Hawk, POSH Mai, POSH Xanadu, and
        POSH Zest etc. I provide fast, secure access to maintenance and part
        manuals from SharePoint, powered by Azure OpenAI.
      </p>
      <div className="prompt-card-wrapper">
        <div className="prompt-card">
          How can I confirm correction functioning of QMD in Peregrine Pacific
          Manual
        </div>
        <div className="prompt-card">
          How to correct the difference in heading on TM-42 and magnetic compass
          look in Peregrine Pacific Manual
        </div>
        <div className="prompt-card">
          What is the procedure for filling oil in chamber 2 for Sandpiper
          Pacific Manual
        </div>
      </div>
    </div>
  );
}

WelcomeScreen.propTypes = {
  isTemporary: PropTypes.bool,
};
