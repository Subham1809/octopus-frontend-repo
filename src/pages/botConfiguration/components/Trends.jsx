import PropTypes from 'prop-types';
import React from 'react';
import { PieChart, Pie, Cell } from 'recharts';
import './Trends.css';

const Trends = ({ summary }) => {
  // Use zeros if API has not returned yet
  const safeSummary = summary || {
    positiveQueries: 50,
    negativeQueries: 50,
  };

  const data = [
    { name: 'Like', value: safeSummary.positiveQueries, color: '#212121' },
    { name: 'Dislike', value: safeSummary.negativeQueries, color: '#D6002A' },
  ];

  return (
    <div className="trends-card">
      <div className="trends-header">Trends</div>
      <div className="trends-divider" />

      <div className="trends-body">
        {/* Donut Chart */}
        <PieChart width={220} height={220}>
          <Pie
            data={data}
            dataKey="value"
            cx="50%"
            cy="50%"
            innerRadius={42}
            outerRadius={85}
            paddingAngle={2}
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
        </PieChart>

        {/* Legend */}
        <div className="trends-legend">
          {data.map((item, index) => (
            <div className="legend-item" key={index}>
              <span
                className={`legend-dot ${
                  item.name === 'Like' ? 'legend-like' : 'legend-dislike'
                }`}
                style={{ backgroundColor: item.color }}
              />
              <span className="legend-label">{item.name}</span>
              <span className="legend-value">{item.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

Trends.propTypes = {
  summary: PropTypes.shape({
    positiveQueries: PropTypes.number,
    negativeQueries: PropTypes.number,
  }),
};

Trends.defaultProps = {
  summary: {
    positiveQueries: 0,
    negativeQueries: 0,
  },
};

export default Trends;
