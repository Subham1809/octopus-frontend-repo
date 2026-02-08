import React, { useState, useEffect } from 'react';

import SharePointLibraries from './components/SharePointLibraries.jsx';
import Loader from '../../components/loader/Loader.jsx';
import {
  logUIEvent,
  logUIError,
  generateCorrelationId,
  CORRELATION_HEADER,
} from '../../telemetry/index.js';
import { getValidAccessToken } from '../../utils/auth.js';

const SharePointConfiguration = () => {
  const [libraries, setLibraries] = useState([]);
  const [loading, setLoading] = useState(false);

  // ---------------- GET SHAREPOINT LIBRARIES ----------------
  const fetchSharePoints = async () => {
    let correlationId = generateCorrelationId(); // Default to generating a new correlationId
    const email = JSON.parse(localStorage.getItem('user'))?.username;
    setLoading(true);

    try {
      // Log the request
      logUIEvent(
        `${correlationId} | ${email} | FE | Fetch SharePoint libraries request initiated | /api/business-units | GET`
      );

      const token = await getValidAccessToken();

      if (!token) {
        return;
      }

      const response = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/business-units`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-correlation-id': correlationId,
          },
        }
      );

      // Check for correlation ID in response headers
      correlationId = response.headers.get(CORRELATION_HEADER) || correlationId;

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Failed to fetch SharePoint libraries: ${text}`);
      }

      const data = await response.json();

      // Map the API structure to the expected structure for <SharePointLibraries />
      const mapped = data.data.map((item) => ({
        id: item.id,
        name: item.name,
        url: item.url,
      }));

      setLibraries(mapped);

      // Log the successful response
      logUIEvent(
        `${correlationId} | ${email} | FE | Fetch SharePoint libraries request successful | /api/business-units | GET | Response: ${JSON.stringify(mapped)}`
      );
    } catch (error) {
      // Log the error response
      logUIError(
        `${correlationId} | ${email} | FE | Fetch SharePoint libraries request failed | /api/business-units | GET | Error: ${error.message}`
      );
      console.error('Error fetching SharePoints:', error);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchSharePoints();
  }, []);

  return (
    <div className="chat-wrapper">
      {loading && <Loader />}

      <SharePointLibraries
        initialLibraries={libraries}
        onRefresh={fetchSharePoints}
      />
    </div>
  );
};

export default SharePointConfiguration;
