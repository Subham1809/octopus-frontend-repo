import PropTypes from 'prop-types';
import React, { useEffect, useState } from 'react';
import './WelcomeScreen.css';

//   Define shared constants for reuse (ESLint clean)
const DEFAULT_HEADING = 'Hi there! I’m Kaiva Octopus Bot';
const DEFAULT_MESSAGE =
  'I’m your AI assistant from KUOK, here to help with vessel-related queries and manuals.';

export default function WelcomeScreen({ isTemporary }) {
  const [heading, setHeading] = useState(DEFAULT_HEADING);
  const [welcomeText, setWelcomeText] = useState('');
  const [loading, setLoading] = useState(false);

  //   Fetch welcome message (only for non-temporary mode)
  useEffect(() => {
    if (isTemporary) {
      return;
    }

    const fetchWelcomeData = async () => {
      try {
        setLoading(true);
        const baseUrl = process.env.REACT_APP_API_BASE_URL;

        //   get stored user token
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        const token = storedUser?.backendToken;

        const response = await fetch(`${baseUrl}/api/bot-config/welcome`, {
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });

        if (!response.ok) {
          console.error('  Unauthorized or failed request:', response.status);
          throw new Error(`Request failed: ${response.status}`);
        }

        const data = await response.json();

        //   API returns: { status: true, data: { welcomeMessage: "..." } }
        const message =
          data?.data?.welcomeMessage?.trim() ||
          data?.welcomeMessage?.trim() ||
          DEFAULT_MESSAGE;

        // Only heading is constant; message comes from API
        setHeading(DEFAULT_HEADING);
        setWelcomeText(message);
      } catch (error) {
        console.error('  Failed to fetch welcome content:', error);
        setHeading(DEFAULT_HEADING);
        setWelcomeText(DEFAULT_MESSAGE);
      } finally {
        setLoading(false);
      }
    };

    fetchWelcomeData();
  }, [isTemporary]);

  /* ----------------- Temporary Chat (unchanged) ----------------- */
  if (isTemporary) {
    return (
      <div className="welcome-container">
        <img alt="bot" className="welcome-logo" src="/KuokFavicon.png" />
        <h2>{DEFAULT_HEADING}</h2>
        <h3>Temporary Chat</h3>
        <p className="welcome-desc">
          You’re in a temporary chat. Messages here won’t be saved. When you
          close this window, your conversation will disappear.
        </p>
      </div>
    );
  }

  /* ----------------- Normal Chat (API-driven message) ----------------- */
  return (
    <div className="welcome-container">
      <img alt="bot" className="welcome-logo" src="/KuokFavicon.png" />

      {loading ? (
        <>
          <h2 className="loading">Loading your personalized greeting...</h2>
          <p className="welcome-desc loading">
            Fetching welcome message for you...
          </p>
        </>
      ) : (
        <>
          <h2>{heading}</h2>
          <p className="welcome-desc">{welcomeText}</p>
        </>
      )}

      {/*  Static cards remain unchanged */}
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
