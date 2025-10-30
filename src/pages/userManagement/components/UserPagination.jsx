import PropTypes from 'prop-types';
import React from 'react';
import { FaArrowLeft, FaArrowRight } from 'react-icons/fa';

const UserPagination = ({ currentPage, totalPages, setCurrentPage }) => {
  if (!totalPages) {
    return null;
  }

  const handlePrevious = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const renderPaginationItems = () => {
    const items = [];

    for (let i = 1; i <= totalPages; i += 1) {
      if (
        i === 1 ||
        i === totalPages ||
        (i >= currentPage - 1 && i <= currentPage + 1)
      ) {
        items.push(
          <button
            key={i}
            type="button"
            className={`page-link ${currentPage === i ? 'active' : ''}`}
            onClick={() => setCurrentPage(i)}
            aria-current={currentPage === i ? 'page' : undefined}
          >
            {i}
          </button>
        );
      } else if (i === 2 && currentPage > 3) {
        items.push(
          <span key="start-ellipsis" className="ellipsis">
            …
          </span>
        );
      } else if (i === totalPages - 1 && currentPage < totalPages - 2) {
        items.push(
          <span key="end-ellipsis" className="ellipsis">
            …
          </span>
        );
      }
    }
    return items;
  };

  return (
    <div className="pagination-wrapper">
      <div className="pagination-container">
        <button
          type="button"
          className="page-nav arrow-btn"
          onClick={handlePrevious}
          disabled={currentPage === 1}
          aria-label="Previous page"
        >
          <FaArrowLeft />
        </button>

        <div className="pagination-list">{renderPaginationItems()}</div>

        <button
          type="button"
          className="page-nav arrow-btn"
          onClick={handleNext}
          disabled={currentPage === totalPages}
          aria-label="Next page"
        >
          <FaArrowRight />
        </button>
      </div>
    </div>
  );
};

UserPagination.propTypes = {
  currentPage: PropTypes.number.isRequired,
  totalPages: PropTypes.number.isRequired,
  setCurrentPage: PropTypes.func.isRequired,
};

export default UserPagination;
