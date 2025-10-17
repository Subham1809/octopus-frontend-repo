import PropTypes from 'prop-types';
import React, { useState, useRef, useEffect } from 'react';
import './FilterSection.css';

const filteredOptions = (options, searchText) =>
  options.filter((opt) => opt.toLowerCase().includes(searchText.toLowerCase()));

const FilterSection = ({ onTemporaryToggle, isTemporary }) => {
  const filterLevels = [
    {
      key: 'zero',
      label: 'Business Unit',
      placeholder: 'Select Site',
      options: ['Company A', 'Company B', 'Company C'],
    },
    {
      key: 'one',
      label: 'Fleet',
      placeholder: 'Select Library',
      options: [
        'Sandpiper Pacific',
        'Piura Pacific',
        'POSH Elegance',
        'POSH HAWK',
        'POSH ZEST',
      ],
    },
    {
      key: 'two',
      label: 'Vessel',
      placeholder: 'Select Folder',
      options: ['Machinery part', 'Electrical part'],
    },
    {
      key: 'three',
      label: 'Document Type',
      placeholder: 'Select Document Type',
      options: ['E-30-MSB', 'E-20-LSB', 'E-50-TSB'],
    },
  ];

  const [filters, setFilters] = useState({
    zero: '',
    one: '',
    two: '',
    three: '',
  });

  const [dropdownOpen, setDropdownOpen] = useState({
    zero: false,
    one: false,
    two: false,
    three: false,
  });

  const [search, setSearch] = useState({
    zero: '',
    one: '',
    two: '',
    three: '',
  });

  const dropdownRefs = {
    zero: useRef(null),
    one: useRef(null),
    two: useRef(null),
    three: useRef(null),
  };

  const wrapperRef = useRef(null);

  const handleSelect = (level, value) => {
    setFilters((prev) => {
      const updated = { ...prev, [level]: value };
      const levelIndex = filterLevels.findIndex((f) => f.key === level);
      // Reset lower-level filters
      for (const f of filterLevels.slice(levelIndex + 1)) {
        updated[f.key] = '';
      }
      return updated;
    });
    setDropdownOpen({ zero: false, one: false, two: false, three: false });
    setSearch((prev) => ({ ...prev, [level]: '' }));
  };

  const toggleDropdown = (level) => {
    setDropdownOpen((prev) => ({
      zero: false,
      one: false,
      two: false,
      three: false,
      [level]: !prev[level],
    }));
  };

  const renderDropdown = (level, options) => {
    const targetRef = dropdownRefs[level];
    const rect = targetRef.current?.getBoundingClientRect();
    const parentRect = targetRef.current?.offsetParent?.getBoundingClientRect();
    const left = rect?.left - parentRect?.left;

    return (
      <div className="Filterdropdown" key={level} style={{ left }}>
        <div className="search-container">
          <input
            aria-label={`Search ${level} filter`}
            placeholder="Search"
            type="text"
            value={search[level]}
            onChange={(e) =>
              setSearch((prev) => ({ ...prev, [level]: e.target.value }))
            }
          />
        </div>
        <div className="dropdown-divider" />
        <ul className="dropdown-list">
          {filteredOptions(options, search[level]).map((opt) => (
            <li key={opt}>
              <button
                className={`dropdown-item ${
                  filters[level] === opt ? 'selected-option' : ''
                }`}
                type="button"
                onClick={() => handleSelect(level, opt)}
              >
                {opt}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setDropdownOpen({ zero: false, one: false, two: false, three: false });
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleTemporaryToggle = (e) => {
    if (onTemporaryToggle) {
      onTemporaryToggle(e.target.checked);
    }
  };

  return (
    <div className="filters-wrapper" ref={wrapperRef}>
      <div className="filter-header">
        {/* Filters section - hidden only when temporary */}
        {!isTemporary && (
          <div className="breadcrumb-filter">
            {filterLevels.map((f, idx) => (
              <React.Fragment key={f.key}>
                <div className="filter-block">
                  <span className="filter-label" id={`${f.key}-label`}>
                    {f.label}
                  </span>
                  <button
                    className={`breadcrumb-item ${
                      dropdownOpen[f.key] ? 'active' : ''
                    }`}
                    disabled={idx > 0 && !filters[filterLevels[idx - 1].key]}
                    ref={dropdownRefs[f.key]}
                    type="button"
                    onClick={() => toggleDropdown(f.key)}
                  >
                    <span>{filters[f.key] || f.placeholder}</span>
                    <span className="arrow-icon">
                      {dropdownOpen[f.key] ? '▴' : '▾'}
                    </span>
                  </button>
                </div>
                {idx < filterLevels.length - 1 && (
                  <span className="breadcrumb-slash">/</span>
                )}
              </React.Fragment>
            ))}
          </div>
        )}

        {/* Temporary checkbox - always visible */}
        <div className="filter-toggle">
          <label className="checkbox-label">
            <input
              checked={isTemporary}
              type="checkbox"
              onChange={handleTemporaryToggle}
            />
            <span className="checkbox-text">Temporary File</span>
          </label>
        </div>
      </div>

      {/* Render dropdowns dynamically */}
      {!isTemporary &&
        filterLevels.map(
          (f) => dropdownOpen[f.key] && renderDropdown(f.key, f.options)
        )}
    </div>
  );
};

FilterSection.propTypes = {
  onTemporaryToggle: PropTypes.func.isRequired,
  isTemporary: PropTypes.bool.isRequired,
};

export default FilterSection;
