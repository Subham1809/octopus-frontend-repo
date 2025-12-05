import { useMsal } from '@azure/msal-react';
import { jwtDecode } from 'jwt-decode';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import KuokLogo from '../../assets/KuokLogo.png';
// import robotImage from '../../assets/LoginPage.png';
import { loginRequest } from '../../AuthConfig.js';
import AccessPopup from '../../components/accessPopup/AccessPopup.jsx';
import Toast from '../../components/toast/Toast.jsx';
import { setUser } from '../../utils/auth.js';
import './LoginScreen.css';

const fetchProfilePhoto = async (token) => {
  try {
    const res = await fetch(
      'https://graph.microsoft.com/v1.0/me/photo/$value',
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (!res.ok) {
      return null;
    }

    return await res.blob();
  } catch (error) {
    console.error('Error fetching profile photo:', error);
    return null;
  }
};

const blobToBase64 = (blob) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('loadend', () => resolve(reader.result));
    reader.addEventListener('error', reject);

    reader.readAsDataURL(blob); // gives full data:image/...;base64,xxxx
  });
};

const LoginScreen = () => {
  const { instance, inProgress } = useMsal();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'info',
    duration: 3000,
  });

  const [isBlockedUser, setIsBlockedUser] = useState(false);

  // This function now contains all your old login logic (used to be in useEffect)
  const completeLoginFlow = async (user) => {
    setLoading(true);

    try {
      const response = await instance.acquireTokenSilent({
        ...loginRequest,
        account: user,
      });
      const accessToken = response.accessToken;
      const idToken = response.idToken;
      const decoded = jwtDecode(idToken);

      let avatarBase64 = null; // NEW VARIABLE

      const photoBlob = await fetchProfilePhoto(accessToken);

      if (photoBlob) {
        // Convert to base64
        try {
          avatarBase64 = await blobToBase64(photoBlob);
        } catch (error) {
          console.error(' Blob to Base64 conversion failed:', error);
        }
      }

      const loginRes = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/auth/login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            avatar: avatarBase64 || null, // NEW FIELD
          }),
        }
      );

      if (loginRes.status === 401 || loginRes.status === 403) {
        setShowPopup(true);
        setIsBlockedUser(true);
        return; // stop further login flow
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
        username: user.username,
        name: data.user.name || decoded.name,
        token: idToken,
        backendToken: data.token,
        role: data.user.role || null,
        userBusinessUnits: data.user.userBusinessUnits || [],
        permissions: Array.isArray(data.user.permissions)
          ? data.user.permissions
          : [],
        avatar: data.user.avatar || null,
      });

      navigate('/chatwindow', { replace: true });
    } catch (error) {
      console.error('Login flow error:', error);
      setToast({
        show: true,
        message:
          'Login failed. Please click "Login with Azure AD" to continue.',
        type: 'error',
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  // Only trigger login when button clicked
  // const handleLoginClick = async () => {
  //   try {
  //     await instance.loginRedirect(loginRequest);
  //   } catch (error) {
  //     console.error('Azure AD login failed:', error);
  //     setShowPopup(true);
  //     setToast({
  //       show: true,
  //       message: 'Azure AD login failed. Please try again.',
  //       type: 'error',
  //       duration: 3000,
  //     });
  //   }
  // };

  // Detect when user comes back from redirect and call the login flow
  useEffect(() => {
    if (isBlockedUser) {
      return;
    }
    const accounts = instance.getAllAccounts();
    if (inProgress === 'none' && accounts.length > 0) {
      setLoading(true);
      completeLoginFlow(accounts[0]);
    }
  }, [inProgress, instance, isBlockedUser]); //   keep as-is

  // ADD THIS NEW EFFECT (this guarantees login always fires)
  useEffect(() => {
    if (isBlockedUser) {
      return;
    }
    const accounts = instance.getAllAccounts();
    if (accounts.length > 0) {
      completeLoginFlow(accounts[0]);
    }
  }, [isBlockedUser]); //   runs once when redirected back

  // AUTO-REDIRECT if no account is logged in
  useEffect(() => {
    if (isBlockedUser) {
      return;
    }
    const accounts = instance.getAllAccounts();
    if (accounts.length === 0 && inProgress === 'none') {
      instance.loginRedirect(loginRequest);
    }
  }, [inProgress, instance, isBlockedUser]);

  return (
    <div className="login-container">
      {loading && (
        <div className="login-loading-screen">
          <div className="loading-content">
            <h2>Signing you in securely...</h2>
            <div className="spinner" />
          </div>
        </div>
      )}

      <div className="top-logo">
        <img alt="Kuok Group Logo" className="loginscreenlogo" src={KuokLogo} />
      </div>

      {/* <div className="login-content">
        <div className="login-left">
          <h1 className="main-title">
            KAIVA Intelligent 
 Support Portal
          </h1>
          <p className="description">
            Welcome to the enhanced KAIVA Chatbot Portal — your intelligent
            workspace for faster answers and effortless document search.
          </p>
          <button
            className="login-button"
            disabled={loading}
            onClick={handleLoginClick}
          >
            <span className="icon">🔒</span> Login with Azure AD
          </button>
        </div>

        <div className="login-right">
          <img alt="Robot" className="robot-image" src={robotImage} />
        </div>
      </div> */}

      <AccessPopup
        buttonText="Close"
        message="You don’t have permission to use this feature at the moment. Please contact your administrator."
        show={showPopup}
        title="Access Restricted"
        onClose={async () => {
          setShowPopup(false);

          await instance.logoutRedirect({
            postLogoutRedirectUri: window.location.origin,
          });
        }}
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
