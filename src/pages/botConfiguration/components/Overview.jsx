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
const getTrendInfo = (percentage) => {
  const value = Number.parseFloat(percentage);

  if (Number.isNaN(value)) {
    return { trend: 'up', color: 'green', change: '0%' };
  }

  const trend = value < 0 ? 'down' : 'up';
  const color = trend === 'down' ? 'red' : 'green';
  const change = `${value}%`;

  return { trend, color, change };
};

const Overview = ({ summary, loading }) => {
  const getStats = () => {
    const tq = getTrendInfo(summary?.tqPercentage ?? 0);
    const pq = getTrendInfo(summary?.pqPercentage ?? 0);
    const nq = getTrendInfo(summary?.nqPercentage ?? 0);
    const nfq = getTrendInfo(summary?.nfqPercentage ?? 0);

    return [
      {
        title: 'Total Queries',
        value: summary?.totalQueries ?? 0,
        ...tq,
        icon: totalIcon,
      },
      {
        title: 'Positive Queries',
        value: summary?.positiveQueries ?? 0,
        ...pq,
        icon: positiveIcon,
      },
      {
        title: 'Negative Queries',
        value: summary?.negativeQueries ?? 0,
        ...nq,
        icon: negativeIcon,
      },
      {
        title: 'No Feedback',
        value: summary?.noFeedbackQueries ?? 0,
        ...nfq,
        icon: noFeedbackIcon,
      },
    ];
  };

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
                  alt={item.trend}
                  className="trend-icon"
                  src={item.trend === 'up' ? upIcon : downIcon}
                />
                <span>{item.change}</span>
              </div>
            </div>

            <div className="stat-right">
              <div className="icon-wrapper">
                <img alt={item.title} src={item.icon} />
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
    tqPercentage: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    pqPercentage: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    nqPercentage: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    nfqPercentage: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  }),
  loading: PropTypes.bool.isRequired,
};

export default Overview;
