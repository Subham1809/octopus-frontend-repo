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
            aria-current={currentPage === i ? 'page' : undefined}
            className={`page-link ${currentPage === i ? 'active' : ''}`}
            key={i}
            type="button"
            onClick={() => setCurrentPage(i)}
          >
            {i}
          </button>
        );
      } else if (i === 2 && currentPage > 3) {
        items.push(
          <span className="ellipsis" key="start-ellipsis">
            …
          </span>
        );
      } else if (i === totalPages - 1 && currentPage < totalPages - 2) {
        items.push(
          <span className="ellipsis" key="end-ellipsis">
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
          aria-label="Previous page"
          className="page-nav arrow-btn prev"
          disabled={currentPage === 1}
          type="button"
          onClick={handlePrevious}
        >
          <FaArrowLeft />
        </button>

        <div className="pagination-list">{renderPaginationItems()}</div>

        <button
          aria-label="Next page"
          className="page-nav arrow-btn next"
          disabled={currentPage === totalPages}
          type="button"
          onClick={handleNext}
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
