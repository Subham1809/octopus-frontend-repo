import PropTypes from 'prop-types';
import React, { useState, useRef, useEffect } from 'react';
import './FilterSection.css';

// 🔹 Helper to filter dropdown options based on search
const filteredOptions = (options, searchText) =>
  options.filter((opt) => opt.toLowerCase().includes(searchText.toLowerCase()));

const FilterSection = ({
  onTemporaryToggle,
  isTemporary,
  filters = {},
  onFiltersChange,
}) => {
  const filterLevels = [
    {
      key: 'zero',
      apiKey: 'businessUnit',
      label: 'Business Unit',
      placeholder: 'Select Site',
      options: ['PCL', 'BWL', 'POSH', 'Kuok Group'],
    },
    {
      key: 'one',
      apiKey: 'fleet',
      label: 'Fleet',
      placeholder: 'Select Library',
      options: [
        'Sandpiper Pacific',
        'Piura Pacific',
        'POSH Elegance',
        'POSH Hawk',
        'POSH Zest',
      ],
    },
    {
      key: 'two',
      apiKey: 'vessel',
      label: 'Vessel',
      placeholder: 'Select Folder',
      options: ['Machinery Part', 'Electrical Part', 'Navigation System'],
    },
    {
      key: 'three',
      apiKey: 'documentType',
      label: 'Document Type',
      placeholder: 'Select Document Type',
      options: ['E-30-MSB', 'E-20-LSB', 'E-50-TSB'],
    },
  ];

  const [selectedFilters, setSelectedFilters] = useState({
    zero: '',
    one: '',
    two: '',
    three: '',
  });

  const [dropdownOpen, setDropdownOpen] = useState({});
  const [search, setSearch] = useState({});
  const dropdownRefs = {
    zero: useRef(null),
    one: useRef(null),
    two: useRef(null),
    three: useRef(null),
  };
  const wrapperRef = useRef(null);

  // ✅ Prefill when filters prop changes
  useEffect(() => {
    if (filters && Object.keys(filters).length > 0) {
      setSelectedFilters({
        zero: filters.businessUnit || '',
        one: filters.fleet || '',
        two: filters.vessel || '',
        three: filters.documentType || '',
      });
    }
  }, [filters]);

  // ✅ Click-outside closes dropdowns
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setDropdownOpen({});
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ✅ Handle select + propagate to parent
  const handleSelect = (level, value) => {
    setSelectedFilters((prev) => {
      const updated = { ...prev, [level]: value };
      // reset lower levels when higher level changes
      const levelIndex = filterLevels.findIndex((f) => f.key === level);
      for (const f of filterLevels.slice(levelIndex + 1)) {
        updated[f.key] = '';
      }

      // 🔹 Build payload in API-key form
      const payload = {
        businessUnit: updated.zero,
        fleet: updated.one,
        vessel: updated.two,
        documentType: updated.three,
      };

      // 🔹 Notify parent (ChatWindow)
      onFiltersChange?.(payload);

      return updated;
    });
    setDropdownOpen({});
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

  const handleTemporaryToggle = (e) => {
    onTemporaryToggle?.(e.target.checked);
  };

  const renderDropdown = (level, options) => (
    <div className="Filterdropdown" key={level}>
      <div className="search-container">
        <input
          aria-label={`Search ${level} filter`}
          placeholder="Search"
          type="text"
          value={search[level] || ''}
          onChange={(e) =>
            setSearch((prev) => ({ ...prev, [level]: e.target.value }))
          }
        />
      </div>
      <div className="dropdown-divider" />
      <ul className="dropdown-list">
        {filteredOptions(options, search[level] || '').map((opt) => (
          <li key={opt}>
            <button
              className={`dropdown-item ${
                selectedFilters[level] === opt ? 'selected-option' : ''
              }`}
              onClick={() => handleSelect(level, opt)}
            >
              {opt}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="filters-wrapper" ref={wrapperRef}>
      <div className="filter-header">
        {!isTemporary && (
          <div className="breadcrumb-filter">
            {filterLevels.map((f, idx) => (
              <React.Fragment key={f.key}>
                <div className="filter-block">
                  <span className="filter-label">{f.label}</span>
                  <button
                    className={`breadcrumb-item ${
                      dropdownOpen[f.key] ? 'active' : ''
                    }`}
                    disabled={
                      idx > 0 && !selectedFilters[filterLevels[idx - 1].key]
                    }
                    ref={dropdownRefs[f.key]}
                    onClick={() => toggleDropdown(f.key)}
                  >
                    <span>{selectedFilters[f.key] || f.placeholder}</span>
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

        <div className="filter-toggle">
          <label className="checkbox-label">
            <span className="checkbox-text">Temporary File</span>
            <input
              checked={isTemporary}
              type="checkbox"
              onChange={handleTemporaryToggle}
            />
          </label>
        </div>
      </div>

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
  filters: PropTypes.shape({
    businessUnit: PropTypes.string,
    fleet: PropTypes.string,
    vessel: PropTypes.string,
    documentType: PropTypes.string,
  }),
  onFiltersChange: PropTypes.func,
};

export default FilterSection;
