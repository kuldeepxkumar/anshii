import { useEffect } from 'react';
import { UNIVERSE_CONFIG } from '../../data/universeConfig';

interface QuoteModalProps {
  index: number;
  onNext: () => void;
  onClose: () => void;
}

export function QuoteModal({ index, onNext, onClose }: QuoteModalProps) {
  const quotes = UNIVERSE_CONFIG.quotes;
  const quote = quotes[index % quotes.length];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Love quote" onClick={onClose}>
      <div className="quote glass" onClick={(e) => e.stopPropagation()}>
        <h3 className="glow">You &amp; Me… Always ♡</h3>
        <p key={index}>“{quote}”</p>
        <div className="row">
          <button
            type="button"
            className="pill"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
          >
            Another quote
          </button>
          <button
            type="button"
            className="pill plain"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
