export default function AnalysisPreview({ analysis }) {
  return (
    <section className="analysis-preview" aria-labelledby="analysis-title">
      <div className="analysis-preview-heading">
        <div>
          <p className="eyebrow">AZURE AI · GPT-4.1-MINI</p>
          <h2 id="analysis-title">AI Project Analysis</h2>
          <p>{analysis.summary || "Your project plan has been analyzed by Azure AI."}</p>
        </div>
        <span className="preview-badge"><span aria-hidden="true">✧</span> AI generated</span>
      </div>

      <div className="analysis-grid">
        <article className="analysis-card">
          <span className="analysis-card-index">01</span>
          <h3>Requirements</h3>
          <p>Core requirements identified for your project:</p>
          <ul className="analysis-requirements">
            {analysis.requirements.map((requirement, index) => <li key={`${index}-${requirement}`}>{requirement}</li>)}
          </ul>
        </article>

        <article className="analysis-card">
          <span className="analysis-card-index">02</span>
          <h3>Selected Technology Stack</h3>
          <p>Your selected technologies are included in the analysis.</p>
          <dl className="stack-summary">
            {analysis.stack.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value || "Not selected"}</dd></div>
            ))}
          </dl>
        </article>

        <article className="analysis-card architecture-card">
          <span className="analysis-card-index">03</span>
          <h3>Architecture outline</h3>
          <p>{analysis.architecture.flow || "Suggested responsibilities for each layer."}</p>
          <div className="architecture-flow">
            <span><small>FRONTEND</small>{analysis.architecture.frontend}</span>
            <b aria-hidden="true">↓</b>
            <span><small>BACKEND API</small>{analysis.architecture.backend}</span>
            <b aria-hidden="true">↓</b>
            <span><small>DATA</small>{analysis.architecture.database}</span>
          </div>
        </article>

        <article className="analysis-card roadmap-preview-card">
          <span className="analysis-card-index">04</span>
          <h3>Development roadmap</h3>
          <p>Suggested implementation phases, generated from your project brief.</p>
          <ol className="preview-roadmap">
            {analysis.roadmap.map((phase, index) => (
              <li key={`${index}-${phase}`}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <div><strong>{phase}</strong></div>
              </li>
            ))}
          </ol>
        </article>

        <article className="analysis-card">
          <span className="analysis-card-index">05</span>
          <h3>Risks & decisions</h3>
          <p>Items to validate before implementation:</p>
          <ul className="analysis-requirements">
            {analysis.risks.map((risk, index) => <li key={`${index}-${risk}`}>{risk}</li>)}
          </ul>
        </article>
      </div>
    </section>
  );
}
