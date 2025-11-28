import PropTypes from 'prop-types';
import React, { useState, useMemo } from 'react';
import { Table, Button, Form, Tooltip, OverlayTrigger } from 'react-bootstrap';

import './SharePointLibraries.css';
import AddSharePointModal from './AddSharePointModal.jsx';
import DeletePopup from './DeletePopup.jsx';
import EditSharePointModal from './EditSharePointModal.jsx';
import { ReactComponent as DeleteIcon } from '../../../assets/DeleteIcon.svg';
import { ReactComponent as EditIcon } from '../../../assets/EditIcon.svg';
import { ReactComponent as SearchIcon } from '../../../assets/searchIcon.svg';
import Toast from '../../../components/toast/Toast.jsx';
import {
  CORRELATION_HEADER,
  generateCorrelationId,
  logUIError,
  logUIEvent,
} from '../../../telemetry/index.js';

const SharePointLibraries = ({ initialLibraries, onRefresh }) => {
  const [query, setQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedLibrary, setSelectedLibrary] = useState(null);

  // DELETE POPUP STATES
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showDeletePopup, setShowDeletePopup] = useState(false);

  // TOAST STATE
  const [toast, setToast] = useState({
    show: false,
    message: '',
    type: 'info',
    duration: 3000,
  });

  const showToast = (message, type = 'info', duration = 3000) => {
    setToast({ show: true, message, type, duration });
  };

  const filteredLibraries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return initialLibraries;
    }

    return initialLibraries.filter((lib) => {
      const name = lib?.name?.toLowerCase() || '';
      const url = lib?.url?.toLowerCase() || '';
      return name.includes(q) || url.includes(q);
    });
  }, [query, initialLibraries]);

  const handleDelete = async () => {
    let correlationId = generateCorrelationId(); // Default to generating a new correlationId
    const email = JSON.parse(localStorage.getItem('user'))?.username;

    try {
      // Log the request
      logUIEvent(
        `${correlationId} | ${email} | frontend | Delete SharePoint library request initiated | /api/business-units/${deleteTarget.id} | DELETE`
      );

      const user = JSON.parse(localStorage.getItem('user'));
      const backendToken = user?.backendToken;

      const response = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/business-units/${deleteTarget.id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${backendToken}`,
          },
        }
      );

      // Check for correlation ID in response headers
      correlationId = response.headers.get(CORRELATION_HEADER) || correlationId;

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Failed to delete SharePoint library: ${text}`);
      }

      onRefresh();
      showToast('Deleted successfully', 'success');

      // Log the successful response
      logUIEvent(
        `${correlationId} | ${email} | frontend | Delete SharePoint library request successful | /api/business-units/${deleteTarget.id} | DELETE`
      );

      setShowDeletePopup(false);
      setDeleteTarget(null);
    } catch (error) {
      // Log the error response
      logUIError(
        `${correlationId} | ${email} | frontend | Delete SharePoint library request failed | /api/business-units/${deleteTarget.id} | DELETE | Error: ${error.message}`
      );
      console.error(error);
      showToast('Failed to delete', 'error');
    }
  };

  const handleEditClick = (lib) => {
    setSelectedLibrary(lib);
    setShowEditModal(true);
  };

  const handleEditSubmit = async (id, payload) => {
    let correlationId = generateCorrelationId(); // Default to generating a new correlationId
    const email = JSON.parse(localStorage.getItem('user'))?.username;

    try {
      // Log the request
      logUIEvent(
        `${correlationId} | ${email} | frontend | Edit SharePoint library request initiated | /api/business-units/${id} | PATCH | Payload: ${JSON.stringify(payload)}`
      );

      const user = JSON.parse(localStorage.getItem('user'));
      const backendToken = user?.backendToken;

      const response = await fetch(
        `${process.env.REACT_APP_API_BASE_URL}/api/business-units/${id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${backendToken}`,
            'x-correlation-id': correlationId,
          },
          body: JSON.stringify(payload),
        }
      );

      // Check for correlation ID in response headers
      correlationId = response.headers.get(CORRELATION_HEADER) || correlationId;

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Failed to update SharePoint library: ${text}`);
      }

      showToast('Updated successfully', 'success');
      setShowEditModal(false);
      onRefresh();

      // Log the successful response
      logUIEvent(
        `${correlationId} | ${email} | frontend | Edit SharePoint library request successful | /api/business-units/${id} | PATCH | Response: ${JSON.stringify(payload)}`
      );
    } catch (error) {
      // Log the error response
      logUIError(
        `${correlationId} | ${email} | frontend | Edit SharePoint library request failed | /api/business-units/${id} | PATCH | Error: ${error.message}`
      );
      console.error(error);
      showToast('Failed to update', 'error');
    }
  };

  return (
    <div className="spl-card">
      {/* Header */}
      <div className="spl-card-header d-flex align-items-center justify-content-between">
        <h1 className="spl-title">SharePoint Libraries</h1>

        <div className="spl-controls d-flex align-items-center">
          {/* Search box */}
          <div
            className={`search-wrapper position-relative ${query ? 'has-text' : ''}`}
          >
            <div className="search-placeholder">
              <SearchIcon />
              <span>Search</span>
            </div>

            <Form.Control
              className="search-input"
              type="text"
              value={query}
              onFocus={(e) => e.target.parentNode.classList.add('focused')}
              onBlur={(e) => e.target.parentNode.classList.remove('focused')}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {/* Add button */}
          <Button
            aria-label="Add SharePoint"
            className="spl-add-btn ms-3"
            variant="primary"
            onClick={() => setShowAddModal(true)}
          >
            + Add SharePoint
          </Button>
        </div>
      </div>

      {/* Table */}
      <Table responsive striped className="user-table" variant="dark">
        <thead>
          <tr>
            <th>SharePoint Name</th>
            <th>SharePoint URL</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {filteredLibraries.length === 0 ? (
            <tr>
              <td colSpan="3" className="text-center py-5 text-muted">
                No records found.
              </td>
            </tr>
          ) : (
            filteredLibraries.map((lib, index) => (
              <tr key={lib.id} className={index % 2 === 0 ? 'alt-row' : ''}>
                <td>{lib.name}</td>

                <td>
                  <a
                    href={lib.url}
                    className="spl-url-link"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {lib.url}
                  </a>
                </td>

                <td className="action-icons">
                  <OverlayTrigger
                    placement="top"
                    overlay={<Tooltip>Delete</Tooltip>}
                  >
                    <button
                      aria-label="Delete library"
                      onClick={() => {
                        setDeleteTarget({ id: lib.id, name: lib.name });
                        setShowDeletePopup(true);
                      }}
                    >
                      <DeleteIcon />
                    </button>
                  </OverlayTrigger>

                  <OverlayTrigger
                    placement="top"
                    overlay={<Tooltip>Edit</Tooltip>}
                  >
                    <button
                      aria-label="Edit library"
                      onClick={() => handleEditClick(lib)}
                    >
                      <EditIcon />
                    </button>
                  </OverlayTrigger>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </Table>

      {/* ADD SHAREPOINT MODAL */}
      <AddSharePointModal
        show={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSubmit={() => {
          onRefresh();
          showToast('Added successfully', 'success');
          setShowAddModal(false);
        }}
      />

      {/* EDIT SHAREPOINT MODAL */}
      <EditSharePointModal
        show={showEditModal}
        selectedLibrary={selectedLibrary}
        onClose={() => setShowEditModal(false)}
        onSubmit={handleEditSubmit}
      />

      {/* DELETE POPUP */}
      <DeletePopup
        show={showDeletePopup}
        handleClose={() => setShowDeletePopup(false)}
        handleDelete={handleDelete}
        userName={deleteTarget?.name}
      />

      {/* TOAST */}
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

SharePointLibraries.propTypes = {
  initialLibraries: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      url: PropTypes.string.isRequired,
    })
  ).isRequired,
  onRefresh: PropTypes.func.isRequired,
};

export default SharePointLibraries;
