import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export default function Toast({ message, tone = 'dark', id = 'toast' }) {
  if (!message) return null;

  const toneClass =
    tone === 'success'
      ? 'bg-brand-800 text-white'
      : tone === 'danger'
      ? 'bg-danger text-white'
      : 'bg-slate-900 text-white';

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'danger'
      ? AlertCircle
      : Info;

  return (
    <div
      id={id}
      role="status"
      aria-live="polite"
      className={`toast inline-flex items-center gap-2 ${toneClass}`}
    >
      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

