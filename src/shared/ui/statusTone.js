// Цвет бейджа для уровня риска и статуса сопровождения.
export const riskTone = (level) =>
  level === 'High' ? 'red' : level === 'Medium' ? 'amber' : level === 'Low' ? 'green' : 'neutral';

export const caseTone = (status) =>
  status === 'Referred' ? 'red' : status === 'Contacted' ? 'blue' : status === 'Monitoring' ? 'amber' : 'neutral';
