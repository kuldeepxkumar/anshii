import { useEffect, useState } from 'react';
import { Check, Mail, X } from 'lucide-react';
import { FOREVER_MAX_NAME_CHARS, FOREVER_MAX_WISH_CHARS } from '../../data/forever';
import type { WishItem } from '../../types/forever';
import { formatWishDate, isValidAuthorName } from '../../utils/foreverHelpers';

const DIALOG_CARD_CLASS =
  'relative w-[calc(100%-1.5rem)] max-w-md rounded-2xl border border-gold bg-card p-5 text-card-foreground shadow-2xl';

const PRIMARY_BTN_CLASS =
  'inline-flex w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50';

interface AuthorNameModalProps {
  open: boolean;
  current: string;
  onSave: (name: string) => void;
  onClose: () => void;
}

export function AuthorNameModal({
  open,
  current,
  onSave,
  onClose,
}: AuthorNameModalProps) {
  const [value, setValue] = useState(current);

  useEffect(() => {
    if (open) setValue(current);
  }, [open, current]);

  if (!open) return null;

  const trimmed = value.trim();
  const valid = isValidAuthorName(value);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="What is your name?"
      className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={DIALOG_CARD_CLASS}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close name dialog"
          className="absolute right-3.5 top-3.5 rounded-sm p-1 opacity-70 transition-opacity hover:opacity-100"
        >
          <X className="size-4" />
        </button>

        <div className="mb-3.5 flex flex-col space-y-1 text-center sm:text-left">
          <h2 className="text-xl font-semibold leading-none tracking-tight">
            What is your name?
          </h2>
          <p className="text-sm text-muted-foreground">
            It is written under your letters and diary pages.
          </p>
        </div>

        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) onSave(trimmed);
          }}
        >
          <input
            autoFocus
            type="text"
            aria-label="Your name"
            maxLength={FOREVER_MAX_NAME_CHARS}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Your name"
            className="h-10 w-full rounded-md border border-input bg-paper px-3 py-1 text-base text-ink shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <button type="submit" disabled={!valid} className={`${PRIMARY_BTN_CLASS} h-10`}>
            Continue
          </button>
        </form>
      </div>
    </div>
  );
}

interface WriteWishModalProps {
  open: boolean;
  name: string;
  wishes: WishItem[];
  saving: boolean;
  onSubmit: (body: string) => void;
  onView: (wish: WishItem) => void;
  onChangeName: () => void;
  onClose: () => void;
}

export function WriteWishModal({
  open,
  name,
  wishes,
  saving,
  onSubmit,
  onView,
  onChangeName,
  onClose,
}: WriteWishModalProps) {
  const [body, setBody] = useState('');

  if (!open) return null;

  const trimmed = body.trim();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Write a wish"
      className="fixed inset-0 z-40 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`${DIALOG_CARD_CLASS} max-h-[90dvh] overflow-y-auto`}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close wish dialog"
          className="absolute right-3.5 top-3.5 rounded-sm p-1 opacity-70 transition-opacity hover:opacity-100"
        >
          <X className="size-4" />
        </button>

        <div className="mb-3.5 flex flex-col space-y-1 text-center sm:text-left">
          <h2 className="text-xl font-semibold leading-none tracking-tight">
            Write a letter wish ♡
          </h2>
          <p className="text-sm text-muted-foreground">
            It will hang sealed in an envelope on the tree until opened.
          </p>
        </div>

        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (trimmed && !saving) {
              onSubmit(trimmed);
              setBody('');
            }
          }}
        >
          <textarea
            autoFocus
            aria-label="Your wish"
            maxLength={FOREVER_MAX_WISH_CHARS}
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="My wish for us…"
            className="w-full rounded-md border border-input bg-paper px-3 py-2 font-hand text-xl leading-snug text-ink shadow-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="min-w-0 truncate font-hand text-lg">– {name}</span>
            <button
              type="button"
              className="shrink-0 text-xs underline underline-offset-2"
              onClick={onChangeName}
            >
              Change name
            </button>
          </div>
          <button
            type="submit"
            disabled={!trimmed || saving}
            className={`${PRIMARY_BTN_CLASS} h-10 gap-1.5`}
          >
            <Mail className="size-3.5" />
            {saving ? 'Sealing…' : 'Seal & hang on the tree'}
          </button>
        </form>

        {wishes.length > 0 && (
          <div className="mt-4 border-t border-border pt-3">
            <h3 className="mb-1.5 text-sm font-semibold text-muted-foreground">
              Sealed envelopes ({wishes.length})
            </h3>
            <ul className="grid max-h-40 gap-1 overflow-y-auto pr-1">
              {[...wishes].reverse().map((wish) => (
                <li key={wish.id}>
                  <button
                    type="button"
                    onClick={() => onView(wish)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg bg-paper px-3 py-1.5 text-left text-sm text-ink transition-colors hover:bg-secondary"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Mail className="size-3.5 shrink-0 text-primary" />
                      <span className="truncate font-semibold">
                        Sealed letter from {wish.authorName}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      Open
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

interface ReadWishModalProps {
  wish: WishItem | null;
  completing?: boolean;
  onComplete?: (wish: WishItem) => void;
  onClose: () => void;
}

export function ReadWishModal({
  wish,
  completing = false,
  onComplete,
  onClose,
}: ReadWishModalProps) {
  if (!wish) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="A wish on the tree"
      className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`${DIALOG_CARD_CLASS} bg-paper text-ink`}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close wish"
          className="absolute right-3.5 top-3.5 rounded-sm p-1 opacity-70 transition-opacity hover:opacity-100"
        >
          <X className="size-4" />
        </button>

        <div className="mb-3 flex flex-col space-y-1 text-center sm:text-left">
          <h2 className="flex items-center justify-center gap-1.5 text-lg font-semibold leading-none tracking-tight sm:justify-start">
            <Mail className="size-4 text-primary" />
            Opened letter
          </h2>
          <p className="text-xs text-muted-foreground">{formatWishDate(wish.createdAt)}</p>
        </div>

        <p className="max-h-[50dvh] overflow-y-auto whitespace-pre-wrap break-words font-hand text-2xl leading-snug">
          {wish.body}
        </p>

        <p className="mt-3 text-right font-hand text-xl text-primary">
          – {wish.authorName} ♡
        </p>

        {onComplete && (
          <div className="mt-4 flex items-center justify-end gap-2 border-t border-border pt-3.5">
            <button
              type="button"
              onClick={() => onComplete(wish)}
              disabled={completing}
              className={`${PRIMARY_BTN_CLASS} h-9 gap-1.5`}
            >
              <Check className="size-3.5" />
              {completing ? 'Completing…' : 'Complete wish'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
