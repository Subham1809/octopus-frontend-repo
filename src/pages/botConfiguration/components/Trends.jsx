import PropTypes from 'prop-types';
import React from 'react';
import { PieChart, Pie, Cell } from 'recharts';
import './Trends.css';

const Trends = ({ summary }) => {
  const safeSummary = summary || {
    positiveQueries: 0,
    negativeQueries: 0,
  };

  const data = [
    {
      id: 1,
      name: 'Like',
      value: safeSummary.positiveQueries,
      color: '#212121',
    },
    {
      id: 2,
      name: 'Dislike',
      value: safeSummary.negativeQueries,
      color: '#D6002A',
    },
  ];

  const hasData =
    safeSummary.positiveQueries > 0 || safeSummary.negativeQueries > 0;

  return (
    <div className="trends-card">
      <div className="trends-header">Trends</div>
      <div className="trends-divider" />

      <div className="trends-body">
        {hasData ? (
          <>
            {/* Donut Chart */}
            <PieChart height={220} width={220}>
              <Pie
                cx="50%"
                cy="50%"
                data={data}
                dataKey="value"
                innerRadius={42}
                outerRadius={85}
                paddingAngle={2}
              >
                {data.map((entry) => (
                  <Cell fill={entry.color} key={`cell-${entry.id}`} />
                ))}
              </Pie>
            </PieChart>

            {/* Legend */}
            <div className="trends-legend">
              {data.map((item) => (
                <div className="legend-item" key={item.id}>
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
          </>
        ) : (
          <div className="no-data">No data available</div>
        )}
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
