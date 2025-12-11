import { useMsal } from '@azure/msal-react';
import { jwtDecode } from 'jwt-decode';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import KuokLogo from '../../assets/KuokLogo.png';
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

export const compressImageBlob = (blob, maxSize = 128, quality = 0.7) => {
  return new Promise((resolve, reject) => {
    const img = new Image();

    img.addEventListener('load', () => {
      const canvas = document.createElement('canvas');
      let { width, height } = img;

      if (width > height) {
        if (width > maxSize) {
          height = (height * maxSize) / width;
          width = maxSize;
        }
      } else {
        if (height > maxSize) {
          width = (width * maxSize) / height;
          height = maxSize;
        }
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
      resolve(compressedBase64);
    });

    img.addEventListener('error', reject);

    img.src = URL.createObjectURL(blob);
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

      //  Fetch and compress avatar BEFORE login request
      let compressedAvatar = null;
      try {
        const blob = await fetchProfilePhoto(accessToken);
        if (blob) {
          compressedAvatar = await compressImageBlob(blob, 128, 0.7);
        }
      } catch (error) {
        console.warn('Avatar fetch/compress skipped:', error);
      }

      //  Single login request with avatar already included
      const loginRes = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/auth/login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            avatar: compressedAvatar, // <== now sending real value
          }),
        }
      );

      if (loginRes.status === 401 || loginRes.status === 403) {
        setShowPopup(true);
        setIsBlockedUser(true);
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
        id: data.user.id,
        username: user.username,
        name: data.user.name || decoded.name,
        token: idToken,
        backendToken: data.token,
        role: data.user.role || null,
        userBusinessUnits: data.user.userBusinessUnits || [],
        permissions: Array.isArray(data.user.permissions)
          ? data.user.permissions
          : [],
        avatar: data.user.avatar || compressedAvatar || null,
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

      {showPopup && (
        <div className="top-logo">
          <img
            alt="Kuok Group Logo"
            className="loginscreenlogo"
            src={KuokLogo}
          />
        </div>
      )}

      <AccessPopup
        buttonText="Logout"
        message="You don’t have permission to use the KAIVA Chatbot at the moment. Please contact your administrator to request access."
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
