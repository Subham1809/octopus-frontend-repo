// --- EXTERNAL DEPENDENCIES ---
import { useMsal } from '@azure/msal-react';
import { BlobServiceClient } from '@azure/storage-blob';
import { jwtDecode } from 'jwt-decode';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

// --- ASSETS ---
import KuokLogo from '../../assets/KuokLogo.png';
import robotImage from '../../assets/LoginPage.png';
import { loginRequest } from '../../AuthConfig.js';
// --- LOCAL COMPONENTS ---
import AccessPopup from '../../components/accessPopup/AccessPopup.jsx';
import Toast from '../../components/toast/Toast.jsx';
import { setUser } from '../../utils/auth.js';
import './LoginScreen.css';

// --- UTILITIES ---

// Fetch profile photo from Microsoft Graph securely
const fetchProfilePhoto = async (token) => {
  try {
    const res = await fetch(
      'https://graph.microsoft.com/v1.0/me/photo/$value',
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (!res.ok) {
      return null; // return null if photo not available
    }
    return await res.blob(); // return photo blob
  } catch (error) {
    console.error('Error fetching profile photo:', error);
    return null; // handle fetch errors gracefully
  }
};

// Upload profile photo to Azure Blob Storage (non-blocking)
const uploadToBlobStorage = async (fileBlob, username) => {
  try {
    const connectionString = process.env.REACT_APP_AZURE_BLOB_CONNECTION_STRING;
    const containerName = process.env.REACT_APP_AZURE_BLOB_CONTAINER_NAME;
    if (!connectionString || !containerName) {
      return; // skip upload if config missing
    }

    const blobServiceClient =
      BlobServiceClient.fromConnectionString(connectionString);
    const containerClient = blobServiceClient.getContainerClient(containerName);
    const blockBlobClient = containerClient.getBlockBlobClient(
      `profile-${username}.jpg`
    );

    await blockBlobClient.uploadData(fileBlob, {
      blobHTTPHeaders: { blobContentType: fileBlob.type },
    });
  } catch (error) {
    console.warn('Blob upload skipped or failed:', error); // non-blocking failure
  }
};

// LOGIN SCREEN COMPONENT
const LoginScreen = () => {
  const { instance, accounts, inProgress } = useMsal(); // MSAL hooks for auth
  const navigate = useNavigate(); // navigation hook

  const [loading, setLoading] = useState(true); // show loading while verifying session
  const [showPopup, setShowPopup] = useState(false); // access restriction popup state
  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'info',
    duration: 3000,
  }); // toast notifications state

  // Handle login button click to trigger Azure AD redirect
  const handleLoginClick = async () => {
    try {
      await instance.loginRedirect(loginRequest);
    } catch (error) {
      console.error('Azure AD login failed:', error);
      setShowPopup(true);
      setToast({
        show: true,
        message: 'Azure AD login failed. Please try again.',
        type: 'error',
        duration: 3000,
      });
    }
  };

  // Auto-login flow when MSAL restores session
  useEffect(() => {
    if (inProgress !== 'none') return; // wait until MSAL is ready

    const loginFlow = async () => {
      if (accounts.length === 0) {
        setLoading(false);
        return;
      }

      try {
        const response = await instance.acquireTokenSilent({
          ...loginRequest,
          account: accounts[0],
        });

        const accessToken = response.accessToken;
        const idToken = response.idToken;
        const decoded = jwtDecode(idToken);

        const blob = await fetchProfilePhoto(accessToken);
        if (blob) {
          uploadToBlobStorage(blob, accounts[0].username);
        }

        const loginRes = await fetch(
          `${process.env.REACT_APP_API_BASE_URL}/api/auth/login`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
          }
        );

        if (loginRes.status === 401 || loginRes.status === 403) {
          setShowPopup(true);
          return;
        }

        if (!loginRes.ok) {
          setToast({
            show: true,
            message: 'Login failed. Please try again.',
            type: 'error',
            duration: 3000,
          });
          return;
        }

        const data = await loginRes.json();

        setUser({
          username: accounts[0].username,
          name: decoded.name,
          token: idToken,
          backendToken: data.token || null,
        });

        navigate('/chatwindow', { replace: true });
      } catch (error) {
        console.error('Login flow error:', error);
        setToast({
          show: true,
          message: 'Login failed. Please try again.',
          type: 'error',
          duration: 3000,
        });
      } finally {
        setLoading(false);
      }
    };

    loginFlow();
  }, [accounts, inProgress]);

  // Show loading screen while login is being verified
  if (loading) {
    return (
      <div className="login-loading-screen">
        <div className="loading-content">
          <h2>Signing you in securely...</h2>
          <div className="spinner" />
        </div>
      </div>
    );
  }

  // Render login page with buttons, images, and popups
  return (
    <div className="login-container">
      <div className="top-logo">
        <img alt="Kuok Group Logo" className="loginscreenlogo" src={KuokLogo} />
      </div>

      <div className="login-content">
        <div className="login-left">
          <h1 className="main-title">
            KAIVA Intelligent <br /> Support Portal
          </h1>
          <p className="description">
            Welcome to the enhanced KAIVA Chatbot Portal — your intelligent
            workspace for faster answers and effortless document search.
          </p>
          <button className="login-button" onClick={handleLoginClick}>
            <span className="icon">🔒</span> Login with Azure AD
          </button>
        </div>

        <div className="login-right">
          <img alt="Robot" className="robot-image" src={robotImage} />
        </div>
      </div>

      {/* Render popups and toast notifications */}
      <AccessPopup
        buttonText="Close"
        message="You don’t have permission to use this feature at the moment. Please contact your administrator."
        show={showPopup}
        title="Access Restricted"
        onClose={() => setShowPopup(false)}
      />
      {toast.show && (
        <Toast
          duration={toast.duration}
          message={toast.message}
          show={toast.show}
          type={toast.type}
          onClose={() => setToast({ ...toast, show: false })}
        />
      )}
    </div>
  );
};

export default LoginScreen;
