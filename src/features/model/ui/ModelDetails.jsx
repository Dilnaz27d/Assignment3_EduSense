import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { selectModelVersion } from '../model/modelSlice';

// /model/:version — карточка версии модели (динамический параметр URL).
export default function ModelDetails() {
  const { version } = useParams();
  const model = useSelector((state) => selectModelVersion(state, version));
  if (!model) return null;

  const metrics = [
    ['ROC AUC', model.metrics.auc],
    ['F1', model.metrics.f1],
    ['Precision', model.metrics.precision],
    ['Recall', model.metrics.recall],
  ];
  const maxImportance = Math.max(...model.featureImportance.map(([, v]) => v));

  return (
    <article className="stack">
      <section className="card">
        <p className="muted">
          {model.version} · {model.status}
        </p>
        <h2>{model.name}</h2>
        <dl className="details">
          <div className="details__row"><dt>Architecture</dt><dd>{model.architecture}</dd></div>
          <div className="details__row"><dt>Modalities</dt><dd>{model.modalities.join(', ')}</dd></div>
          <div className="details__row"><dt>Trained on</dt><dd>{model.trainedOn}</dd></div>
        </dl>
      </section>
      <section className="card">
        <h2>Validation metrics</h2>
        <div className="metrics">
          {metrics.map(([label, value]) => (
            <div key={label} className="metric">
              <span className="metric__value">{value.toFixed(2)}</span>
              <span className="muted small">{label}</span>
            </div>
          ))}
        </div>
        <p className="muted small">Illustrative values on synthetic data, not research results.</p>
      </section>
      <section className="card">
        <h2>Feature importance</h2>
        <ul className="bars">
          {model.featureImportance.map(([feature, value]) => (
            <li key={feature} className="bars__row">
              <span className="bars__label">{feature}</span>
              <span className="bars__track">
                <span className="bars__fill" style={{ width: `${(value / maxImportance) * 100}%` }} />
              </span>
              <span className="bars__value">{value.toFixed(2)}</span>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}

export function ModelHint() {
  return <div className="card muted">Select a model version on the left to see its details.</div>;
}
