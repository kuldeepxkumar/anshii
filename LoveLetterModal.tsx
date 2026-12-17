import { useEffect, useMemo, useState } from 'react';
import { Feather, X } from 'lucide-react';
import { UNIVERSE_CONFIG } from '../../data/universeConfig';

interface LoveLetterModalProps {
  onClose: () => void;
}

export function LoveLetterModal({ onClose }: LoveLetterModalProps) {
  const fullText = UNIVERSE_CONFIG.letter;
  const glyphs = useMemo(() => Array.from(fullText), [fullText]);
  const [charsVisible, setCharsVisible] = useState(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return glyphs.length;
    }
    return 0;
  });
  const done = charsVisible >= glyphs.length;

  useEffect(() => {
    if (done) return;
    const timer = window.setInterval(() => {
      setCharsVisible((prev) => {
        const next = Math.min(prev + 2, glyphs.length);
        if (next >= glyphs.length) {
          window.clearInterval(timer);
        }
        return next;
      });
    }, 24);
    return () => window.clearInterval(timer);
  }, [done, glyphs.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Love letter" onClick={onClose}>
      <div className="letter" onClick={(e) => e.stopPropagation()}>
        <article
          className="card"
          onClick={() => {
            if (!done) setCharsVisible(glyphs.length);
          }}
        >
          <button
            type="button"
            className="close-x"
            aria-label="Close the letter"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
          >
            <X className="size-4" />
          </button>

          <div className="letter-frame">
            <header className="letter-head">
              <span className="wax-crest" aria-hidden="true">
                ♡
              </span>
              <span className="eyebrow">
                <Feather className="size-3" aria-hidden="true" />
                A Handwritten Note For You
              </span>
              <h3 className="heading">My Love ♡</h3>
            </header>

            <p className="body">
              {glyphs.slice(0, charsVisible).join('')}
              {!done && <span className="nib-cursor" aria-hidden="true" />}
            </p>

            <footer className="letter-foot">
              <p className={`sign ${done ? 'on' : ''}`}>Forever yours, with all my heart ♡</p>
              <button
                type="button"
                className="close"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
              >
                Fold &amp; Close
              </button>
            </footer>
          </div>
        </article>
      </div>
    </div>
  );
}
