import React, { useState, useEffect } from 'react';
import './BotConfiguration.css';

import AiModel from './components/AiModel.jsx';
import FailureMessage from './components/FailureMessage.jsx';
import Overview from './components/Overview.jsx';
import Trends from './components/Trends.jsx';
import WelcomeMessage from './components/WelcomeMessage.jsx';
import Loader from '../../components/loader/Loader.jsx';
import Toast from '../../components/toast/Toast.jsx';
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
  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'success',
    duration: 3000,
  });
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    // setTimeout(() => setToast({ show: false, message: '', type: '' }), 3000);
  };

  useEffect(() => {
    const user = getUser();
    if (user?.role) {
      setUserRole(user.role.toLowerCase());
    }
  }, []);

  // ----------------- FETCH SUMMARY -----------------
  const fetchSummary = async (token) => {
    let correlationId = generateCorrelationId();
    const email = JSON.parse(localStorage.getItem('user'))?.username;

    try {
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
            'x-correlation-id': correlationId,
          },
        }
      );

      correlationId = res.headers.get(CORRELATION_HEADER) || correlationId;

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Failed to fetch bot summary: ${text}`);
      }

      const data = await res.json();
      setSummary(data);

      logUIEvent(
        `${correlationId} | ${email} | frontend | Fetch bot summary request successful | /api/bot-config/summary | GET | Response: ${JSON.stringify(data)}`
      );
    } catch (error) {
      logUIError(
        `${correlationId} | ${email} | frontend | Fetch bot summary request failed | /api/bot-config/summary | GET | Error: ${error.message}`
      );
      console.error('Error fetching bot summary:', error);
    }
  };

  // ----------------- FETCH CONFIG -----------------
  const fetchConfig = async (token) => {
    let correlationId = generateCorrelationId(); //  ADDED LOGGER
    const email = JSON.parse(localStorage.getItem('user'))?.username; //

    try {
      //  Log API request
      logUIEvent(
        `${correlationId} | ${email} | frontend | Fetch bot config request initiated | /api/bot-config | GET`
      );

      const res = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/bot-config`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-correlation-id': correlationId, //
          },
        }
      );

      correlationId = res.headers.get(CORRELATION_HEADER) || correlationId; //

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Failed to fetch bot configuration: ${text}`);
      }

      const data = await res.json();
      setConfig(data.data);

      //  Log successful response
      logUIEvent(
        `${correlationId} | ${email} | frontend | Fetch bot config successful | /api/bot-config | GET | Response: ${JSON.stringify(
          data
        )}`
      );
    } catch (error) {
      //  Log error
      logUIError(
        `${correlationId} | ${email} | frontend | Fetch bot config failed | /api/bot-config | GET | Error: ${error.message}`
      );
      console.error('Error fetching bot configuration:', error);
    }
  };

  // ----------------- PATCH CONFIG -----------------
  const handleUpdateConfig = async (updatedFields) => {
    if (!config || !config.id) {
      return;
    }

    setSaving(true);

    let correlationId = generateCorrelationId(); //
    const email = JSON.parse(localStorage.getItem('user'))?.username; //

    try {
      const user = JSON.parse(localStorage.getItem('user'));
      const token = user?.backendToken;

      //  Log request start
      logUIEvent(
        `${correlationId} | ${email} | frontend | Update bot config request initiated | /api/bot-config/${config.id} | PATCH | Payload: ${JSON.stringify(
          updatedFields
        )}`
      );

      const res = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/bot-config/${config.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-correlation-id': correlationId, //
          },
          body: JSON.stringify(updatedFields),
        }
      );

      correlationId = res.headers.get(CORRELATION_HEADER) || correlationId;

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Failed to update bot configuration: ${text}`);
      }

      showToast('Update bot config successful', 'success');
      //  Log success
      logUIEvent(
        `${correlationId} | ${email} | frontend | Update bot config successful | /api/bot-config/${config.id} | PATCH | Response: ${JSON.stringify(
          res.status
        )}`
      );
    } catch (error) {
      //  Log error
      logUIError(
        `${correlationId} | ${email} | frontend | Update bot config failed | /api/bot-config/${config.id} | PATCH | Error: ${error.message}`
      );
      console.error('Error updating bot configuration:', error);
      showToast('Update bot config failed', 'error');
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
    <>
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
      {toast.show && (
        <Toast
          duration={toast.duration}
          message={toast.message}
          show={toast.show}
          type={toast.type}
          onClose={() => setToast({ ...toast, show: false })}
        />
      )}
    </>
  );
};

export default BotConfiguration;
