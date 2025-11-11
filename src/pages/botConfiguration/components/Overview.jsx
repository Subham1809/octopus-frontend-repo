import PropTypes from 'prop-types';
import React from 'react';
import './Overview.css';

import downIcon from '../../../assets/down.png';
import negativeIcon from '../../../assets/negative.png';
import noFeedbackIcon from '../../../assets/nofeedback.png';
import positiveIcon from '../../../assets/positive.png';
import totalIcon from '../../../assets/total.png';
import upIcon from '../../../assets/up.png';

// ---------- OUTER SCOPE HELPERS ----------
const getTrendColor = (trend) => (trend === 'down' ? 'red' : 'green');

const Overview = ({ summary, loading }) => {
  // Use zeroes as defaults if API has not returned yet
  const safeSummary = summary || {
    totalQueries: 0,
    positiveQueries: 0,
    negativeQueries: 0,
    noFeedbackQueries: 0,
  };

  const getStats = () => [
    {
      title: 'Total Queries',
      value: safeSummary.totalQueries,
      change: '+0%',
      trend: 'up',
      color: getTrendColor('up'),
      icon: totalIcon,
    },
    {
      title: 'Positive Queries',
      value: safeSummary.positiveQueries,
      change: '+0%',
      trend: 'up',
      color: getTrendColor('up'),
      icon: positiveIcon,
    },
    {
      title: 'Negative Queries',
      value: safeSummary.negativeQueries,
      change: '-0%',
      trend: 'down',
      color: getTrendColor('down'),
      icon: negativeIcon,
    },
    {
      title: 'No Feedback',
      value: safeSummary.noFeedbackQueries,
      change: '+0%',
      trend: 'up',
      color: getTrendColor('up'),
      icon: noFeedbackIcon,
    },
  ];

  const stats = getStats();

  return (
    <div className="overview-card">
      {loading && (
        <div className="loader-overlay">
          <div className="loader" />
        </div>
      )}

      <h2 className="overview-title">Overview</h2>
      <hr className="overview-divider" />

      <div className="overview-stats">
        {stats.map((item, index) => (
          <div className="stat-box" key={index}>
            <div className="stat-left">
              <h3>{item.value}</h3>
              <p>{item.title}</p>
              <div className={`trend ${item.color}`}>
                <img
                  src={item.trend === 'up' ? upIcon : downIcon}
                  alt={item.trend}
                  className="trend-icon"
                />
                <span>{item.change}</span>
              </div>
            </div>
            <div className="stat-right">
              <div className="icon-wrapper">
                <img src={item.icon} alt={item.title} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ---------- PROP TYPES ----------
Overview.propTypes = {
  summary: PropTypes.shape({
    totalQueries: PropTypes.number,
    positiveQueries: PropTypes.number,
    negativeQueries: PropTypes.number,
    noFeedbackQueries: PropTypes.number,
  }),
  loading: PropTypes.bool.isRequired,
};

// default props
Overview.defaultProps = {
  summary: {
    totalQueries: 0,
    positiveQueries: 0,
    negativeQueries: 0,
    noFeedbackQueries: 0,
  },
};

export default Overview;
