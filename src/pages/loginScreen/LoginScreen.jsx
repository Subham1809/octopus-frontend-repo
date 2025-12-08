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

// const blobToBase64 = (blob) => {
//   return new Promise((resolve, reject) => {
//     const reader = new FileReader();
//     reader.addEventListener('loadend', () => resolve(reader.result));
//     reader.addEventListener('error', reject);

//     reader.readAsDataURL(blob); // gives full data:image/...;base64,xxxx
//   });
// };

/**
 * Compress an image Blob using Canvas.
 * Returns a Base64 string (data:image/jpeg;base64,...)
 */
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

const updateUserAvatar = async (accessToken, backendToken) => {
  try {
    const blob = await fetchProfilePhoto(accessToken);
    if (!blob) {
      return;
    }

    // Compress 128px JPEG
    const compressed = await compressImageBlob(blob, 128, 0.7);

    // Send to backend (non-blocking)
    await fetch(`${process.env.REACT_APP_API_BASE_URL}/api/user/avatar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${backendToken}`,
      },
      body: JSON.stringify({ avatar: compressed }),
    });
  } catch (error) {
    console.error('Avatar update failed:', error);
  }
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

      const loginRes = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/auth/login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            avatar: null,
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

      // Fire-and-forget avatar fetch + upload after login
      updateUserAvatar(accessToken, data.token).catch((error) => {
        console.error('Avatar sync failed:', error);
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
  // 1️⃣ Runs ONLY when MSAL finishes redirect back to the app
  useEffect(() => {
    const accounts = instance.getAllAccounts();

    // User returned from redirect → finish login
    if (inProgress === 'none' && accounts.length > 0 && !isBlockedUser) {
      completeLoginFlow(accounts[0]);
    }
  }, [inProgress, isBlockedUser]);

  // 2️⃣ If no account → trigger login only ONCE
  useEffect(() => {
    if (inProgress !== 'none') {
      return;
    }

    const accounts = instance.getAllAccounts();
    if (accounts.length === 0 && !isBlockedUser) {
      instance.loginRedirect(loginRequest);
    }
  }, [inProgress, isBlockedUser]);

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
        buttonText="Logout"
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
