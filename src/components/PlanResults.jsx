import { useState } from 'react';
import './PlanResults.css';

function PlanResults({ plans, selectedPlans, onSelectPlan, onCompare, onBackToSearch }) {
  const [hoveredPlan, setHoveredPlan] = useState(null);
  const isSelected = (plan) => selectedPlans.some(p => p.PlanId === plan.PlanId);

  // Calculate score breakdown for tooltip
  const getScoreBreakdown = (plan) => {
    const breakdown = [];

    // Price factor (max 40 points)
    if (plan.premium) {
      breakdown.push('Price match: Up to 40 pts');
    }

    // Metal level (20 points)
    if (plan.MetalLevel) {
      breakdown.push('Metal level match: 20 pts');
    }

    // Plan type (15 points)
    if (plan.PlanType) {
      breakdown.push('Plan type match: 15 pts');
    }

    // Dental coverage (15 points)
    if (plan.DentalOnlyPlan === 'Yes') {
      breakdown.push('Dental coverage: 15 pts');
    }

    // Network availability (10 points)
    if (plan.NetworkURL || plan.networkName) {
      breakdown.push('Network info: 10 pts');
    }

    // New plan bonus (5 points)
    if (plan.IsNewPlan !== 'Existing') {
      breakdown.push('New plan bonus: 5 pts');
    }

    return breakdown;
  };

  return (
    <div className="plan-results">
      <div className="results-header">
        <div>
          <h2>Found {plans.length} plans for you</h2>
          <p>Select up to 3 plans to compare</p>
        </div>
        <div className="header-actions">
          {selectedPlans.length >= 2 && (
            <button onClick={onCompare} className="compare-btn">
              Compare {selectedPlans.length} Plans
            </button>
          )}
          <button onClick={onBackToSearch} className="back-btn">
            New Search
          </button>
        </div>
      </div>

      {plans.length === 0 ? (
        <div className="no-results">
          <p>No plans found matching your criteria. Try adjusting your search.</p>
          <button onClick={onBackToSearch}>Back to Search</button>
        </div>
      ) : (
        <div className="plans-grid">
          {plans.map((plan) => (
            <div
              key={plan.PlanId}
              className={`plan-card ${isSelected(plan) ? 'selected' : ''}`}
            >
              <div className="plan-card-header">
                <div>
                  <h3>{plan.PlanMarketingName}</h3>
                </div>
                <div
                  className="plan-score"
                  onMouseEnter={() => setHoveredPlan(plan.PlanId)}
                  onMouseLeave={() => setHoveredPlan(null)}
                >
                  <span className="score-value">{Math.round(plan.score)}</span>
                  <span className="score-label">Score</span>
                  {hoveredPlan === plan.PlanId && (
                    <div className="score-tooltip">
                      <div className="tooltip-header">Score Breakdown:</div>
                      <ul>
                        {getScoreBreakdown(plan).map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                      <div className="tooltip-footer">
                        Total: {Math.round(plan.score)}/100
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="plan-premium">
                <span className="premium-amount">${plan.premium}</span>
                <span className="premium-label">/month</span>
              </div>

              <div className="plan-details">
                <div className="detail-row">
                  <span className="detail-label">Metal Level:</span>
                  <span className="detail-value metal-level">{plan.MetalLevel || 'N/A'}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Plan Type:</span>
                  <span className="detail-value">{plan.PlanType || 'N/A'}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Network:</span>
                  <span className="detail-value">{plan.networkName || 'N/A'}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Dental:</span>
                  <span className="detail-value">
                    {plan.DentalOnlyPlan === 'Yes' || plan.DentalOnlyPlan === true ? 'Yes' : 'No'}
                  </span>
                </div>
              </div>

              <button
                onClick={() => onSelectPlan(plan)}
                className={`select-btn ${isSelected(plan) ? 'selected' : ''}`}
                disabled={!isSelected(plan) && selectedPlans.length >= 3}
              >
                {isSelected(plan) ? '✓ Selected' : 'Select to Compare'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default PlanResults;
