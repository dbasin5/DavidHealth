import './PlanComparison.css';

function PlanComparison({ plans, onBack }) {
  if (plans.length < 2) {
    return (
      <div className="plan-comparison">
        <p>Select at least 2 plans to compare</p>
        <button onClick={onBack}>Back to Results</button>
      </div>
    );
  }

  const comparisonFields = [
    { key: 'IssuerMarketPlaceMarketingName', label: 'Issuer' },
    { key: 'premium', label: 'Monthly Premium', format: (v) => `$${v}` },
    { key: 'score', label: 'Match Score', format: (v) => Math.round(v) },
    { key: 'MetalLevel', label: 'Metal Level' },
    { key: 'PlanType', label: 'Plan Type' },
    { key: 'networkName', label: 'Network' },
    { key: 'DentalOnlyPlan', label: 'Dental Only', format: (v) => v === 'Yes' || v === true ? 'Yes' : 'No' },
    { key: 'IsNewPlan', label: 'New Plan', format: (v) => v === 'Existing' ? 'No' : 'Yes' },
    { key: 'DesignType', label: 'Design Type' },
    { key: 'CompositeRatingOffered', label: 'Composite Rating' },
    { key: 'ChildOnlyOffering', label: 'Child Only Offering' }
  ];

  return (
    <div className="plan-comparison">
      <div className="comparison-header">
        <h2>Plan Comparison</h2>
        <button onClick={onBack} className="back-btn">
          ← Back to Results
        </button>
      </div>

      <div className="comparison-table-container">
        <table className="comparison-table">
          <thead>
            <tr>
              <th className="field-label"></th>
              {plans.map((plan) => (
                <th key={plan.PlanId} className="plan-column">
                  <div className="plan-header">
                    <h3>{plan.PlanMarketingName}</h3>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {comparisonFields.map((field) => (
              <tr key={field.key}>
                <td className="field-label">{field.label}</td>
                {plans.map((plan) => {
                  const value = plan[field.key];
                  const displayValue = field.format
                    ? field.format(value)
                    : value || 'N/A';

                  // Highlight best values for certain fields
                  let className = '';
                  if (field.key === 'premium') {
                    const minPremium = Math.min(...plans.map(p => p.premium));
                    if (value === minPremium) className = 'best-value';
                  } else if (field.key === 'score') {
                    const maxScore = Math.max(...plans.map(p => p.score));
                    if (value === maxScore) className = 'best-value';
                  }

                  return (
                    <td key={plan.PlanId} className={className}>
                      {displayValue}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="comparison-summary">
        <h3>Summary</h3>
        <div className="summary-cards">
          {plans.map((plan) => (
            <div key={plan.PlanId} className="summary-card">
              <h4>{plan.PlanMarketingName}</h4>
              <div className="summary-items">
                <div className="summary-item">
                  <strong>Best for:</strong>
                  {plan.premium === Math.min(...plans.map(p => p.premium))
                    ? ' Lowest cost'
                    : plan.score === Math.max(...plans.map(p => p.score))
                    ? ' Best match'
                    : ' Good coverage'}
                </div>
                <div className="summary-item">
                  <strong>Monthly cost:</strong> ${plan.premium}
                </div>
                <div className="summary-item">
                  <strong>Match score:</strong> {Math.round(plan.score)}/100
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default PlanComparison;
