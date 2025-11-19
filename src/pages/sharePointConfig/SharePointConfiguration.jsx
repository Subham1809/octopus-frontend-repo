import React, { useState, useEffect } from 'react';

import SharePointLibraries from './components/SharePointLibraries.jsx';
import {
  logUIEvent,
  logUIError,
  generateCorrelationId,
} from '../../telemetry/index.js';

const SharePointConfiguration = () => {
  const [libraries, setLibraries] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleEdit = (id) => {
    console.log('Edit library:', id);
  };

  const handleAdd = () => {
    console.log('Add new library');
  };

  // ---------------- GET SHAREPOINT LIBRARIES ----------------
  const fetchSharePoints = async () => {
    const correlationId = generateCorrelationId();
    setLoading(true);

    try {
      logUIEvent('FetchSharePoints_RequestSent', {
        correlationId,
        requestPath: '/api/business-units',
      });

      const user = JSON.parse(localStorage.getItem('user'));
      const token = user?.backendToken;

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

      if (!response.ok) {
        throw new Error('Failed to fetch SharePoint libraries');
      }

      const data = await response.json();

      // Map the API structure to the expected structure for <SharePointLibraries />
      const mapped = data.data.map((item) => ({
        id: item.id,
        name: item.name,
        url: item.url,
      }));

      setLibraries(mapped);

      logUIEvent('FetchSharePoints_ResponseReceived', {
        correlationId,
        httpStatusCode: response.status,
        librariesCount: mapped.length,
      });
    } catch (error) {
      logUIError(error, {
        correlationId,
        requestPath: '/api/business-units',
      });
      console.error('Error fetching SharePoints:', error);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchSharePoints();
  }, []);

  return (
    <div className="chat-wrapper">
      {loading && (
        <div className="loader-overlay">
          <div className="loader" />
        </div>
      )}

      <SharePointLibraries
        initialLibraries={libraries}
        onAdd={handleAdd}
        onEdit={handleEdit}
      />
    </div>
  );
};

export default SharePointConfiguration;
