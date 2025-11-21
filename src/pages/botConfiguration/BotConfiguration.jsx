import React, { useState, useEffect } from 'react';
import './BotConfiguration.css';

import AiModel from './components/AiModel.jsx';
import FailureMessage from './components/FailureMessage.jsx';
import Overview from './components/Overview.jsx';
import Trends from './components/Trends.jsx';
import WelcomeMessage from './components/WelcomeMessage.jsx';
import Loader from '../../components/loader/Loader.jsx';
import {
  CORRELATION_HEADER,
  generateCorrelationId,
  logUIError,
  logUIEvent,
} from '../../telemetry/index.js';
import { getUser } from '../../utils/auth.js';

const BotConfiguration = () => {
  const [summary, setSummary] = useState(null);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [userRole, setUserRole] = useState('user');

  useEffect(() => {
    const user = getUser();
    if (user?.role) {
      setUserRole(user.role.toLowerCase());
    }
  }, []);
  // ----------------- FETCH HELPERS -----------------
  const fetchSummary = async (token) => {
    let correlationId = generateCorrelationId();
    const email = JSON.parse(localStorage.getItem('user'))?.email;

    try {
      // Log API request
      logUIEvent(
        `${correlationId} | ${email} | frontend | Fetch bot summary request initiated | /api/bot-config/summary | GET`
      );

      const res = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/bot-config/summary`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // Check for correlation ID in response headers
      correlationId = res.headers.get(CORRELATION_HEADER) || correlationId;

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Failed to fetch bot summary: ${text}`);
      }

      const data = await res.json();
      setSummary(data);

      // Log successful response
      logUIEvent(
        `${correlationId} | ${email} | frontend | Fetch bot summary request successful | /api/bot-config/summary | GET | Response: ${JSON.stringify(data)}`
      );
    } catch (error) {
      // Log API error
      logUIError(
        `${correlationId} | ${email} | frontend | Fetch bot summary request failed | /api/bot-config/summary | GET | Error: ${error.message}`
      );
      console.error('Error fetching bot summary:', error);
    }
  };

  const fetchConfig = async (token) => {
    try {
      const res = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/bot-config`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (!res.ok) {
        throw new Error('Failed to fetch bot configuration');
      }
      const data = await res.json();
      setConfig(data.data);
    } catch (error) {
      console.error('Error fetching bot configuration:', error);
    }
  };

  // ----------------- PATCH HANDLER -----------------
  const handleUpdateConfig = async (updatedFields) => {
    if (!config || !config.id) {
      return;
    }
    setSaving(true);
    try {
      const user = JSON.parse(localStorage.getItem('user'));
      const token = user?.backendToken;

      const res = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/bot-config/${config.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(updatedFields),
        }
      );

      if (!res.ok) {
        throw new Error('Failed to update bot configuration');
      }
      const updatedData = await res.json();
      setConfig(updatedData.data); // Update local state
    } catch (error) {
      console.error('Error updating bot configuration:', error);
    } finally {
      setSaving(false);
    }
  };

  // ----------------- EFFECT -----------------
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const user = JSON.parse(localStorage.getItem('user'));
        const token = user?.backendToken;
        if (!token) {
          throw new Error('Missing backend token');
        }
        await Promise.all([fetchSummary(token), fetchConfig(token)]);
      } catch (error) {
        console.error('Error fetching bot data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  return (
    <div className="bot-config-wrapper">
      {loading && <Loader />}

      <div className="bot-config-container">
        <Overview loading={loading} summary={summary} />

        <div className="content-row">
          <div className="left-column">
            <Trends loading={loading} summary={summary} />
            <AiModel
              config={config}
              loading={loading}
              saving={saving}
              userRole={userRole}
              onSave={(newModel) => handleUpdateConfig(newModel)}
            />
          </div>

          <div className="messages-container">
            <WelcomeMessage
              config={config}
              loading={loading}
              saving={saving}
              userRole={userRole}
              onSave={(newMessage) =>
                handleUpdateConfig({ welcomeMessage: newMessage })
              }
            />
            <FailureMessage
              config={config}
              loading={loading}
              saving={saving}
              userRole={userRole}
              onSave={(newFailureMessages) =>
                handleUpdateConfig(newFailureMessages)
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default BotConfiguration;
