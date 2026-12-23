import { Badge } from './index';
import { riskTone } from './statusTone';

// Шкала риска: ширина полосы = вероятность из модели (0..1)
export function RiskMeter({ score, level }) {
  if (score === null || score === undefined) return <Badge tone="neutral">Not processed</Badge>;
  return (
    <span className="risk">
      <Badge tone={riskTone(level)}>{level}</Badge>
      <span className="risk__track" aria-hidden="true">
        <span className={`risk__fill risk__fill--${level.toLowerCase()}`} style={{ width: `${score * 100}%` }} />
      </span>
      <span className="risk__value">{score.toFixed(2)}</span>
    </span>
  );
}
