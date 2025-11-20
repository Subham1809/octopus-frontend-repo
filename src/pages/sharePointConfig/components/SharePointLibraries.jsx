import PropTypes from 'prop-types';
import React, { useState, useMemo } from 'react';
import { Table, Button, Form } from 'react-bootstrap';
import './SharePointLibraries.css';

import { ReactComponent as EditIcon } from '../../../assets/EditIcon.svg';
import { ReactComponent as SearchIcon } from '../../../assets/searchIcon.svg';

const SharePointLibraries = ({ initialLibraries, onEdit, onAdd }) => {
  const [query, setQuery] = useState('');

  // Search filter (name or URL)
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

  const handleEdit = (id) => {
    if (typeof onEdit === 'function') {
      onEdit(id);
    }
  };

  const handleAdd = () => {
    if (typeof onAdd === 'function') {
      onAdd();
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
            {/* Custom placeholder with icon + text */}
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
            onClick={handleAdd}
          >
            Add SharePoint
          </Button>
        </div>
      </div>

      {/* Table */}
      <Table responsive striped className="user-table" variant="dark">
        <thead>
          <tr>
            <th>SharePoint Name</th>
            <th>SharePoint URL</th>
            <th className="text-end">Action</th>
          </tr>
        </thead>

        <tbody>
          {filteredLibraries.length === 0 ? (
            <tr>
              <td className="text-center py-5 text-muted" colSpan="3">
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

                <td className="text-end">
                  <button
                    aria-label={`Edit ${lib.name}`}
                    className="spl-action-btn"
                    type="button"
                    onClick={() => handleEdit(lib.id)}
                  >
                    <EditIcon />
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </Table>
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
  onEdit: PropTypes.func,
  onAdd: PropTypes.func,
};

export default SharePointLibraries;
