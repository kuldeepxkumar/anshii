import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  ImagePlus,
  List,
  PenLine,
  Trash2,
  X,
} from 'lucide-react';
import {
  FOREVER_MAX_ENTRY_CHARS,
  FOREVER_MAX_NAME_CHARS,
  FOREVER_MAX_PHOTOS,
} from '../../data/forever';
import type { DiaryEntry, DiaryEntrySaveInput, DiaryPhoto } from '../../types/forever';
import {
  formatLongDiaryDate,
  getEntriesForDate,
  isEntryOwnedBy,
  isValidAuthorName,
  shiftIsoDate,
  sortDiaryEntriesForIndex,
} from '../../utils/foreverHelpers';

async function compressDiaryImage(file: File, maxDimension = 1600): Promise<Blob> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      throw new Error('This browser cannot prepare photos');
    }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Photo failed'))),
        'image/jpeg',
        0.85
      )
    );
  }

  return file;
}

interface DiaryEditorPageProps {
  date: string;
  dayEntries: DiaryEntry[];
  name: string;
  onAuthorChange: (name: string) => void;
  onSave: (input: DiaryEntrySaveInput) => Promise<void>;
  onDelete: (entryId: string) => Promise<void>;
  onUpload: (blob: Blob) => Promise<DiaryPhoto>;
  onCancelWrite: () => void;
  onNotify: (message: string, kind: 'success' | 'error') => void;
}

function DiaryEditorPage({
  date,
  dayEntries,
  name,
  onAuthorChange,
  onSave,
  onDelete,
  onUpload,
  onCancelWrite,
  onNotify,
}: DiaryEditorPageProps) {
  const [writer, setWriter] = useState(name);
  const matchedEntry = dayEntries.find((entry) => isEntryOwnedBy(entry, writer));
  const [context, setContext] = useState(matchedEntry?.context ?? '');
  const [body, setBody] = useState(matchedEntry?.body ?? '');
  const [photos, setPhotos] = useState<DiaryPhoto[]>(matchedEntry?.photos ?? []);
  const [busy, setBusy] = useState<'photo' | 'save' | 'delete' | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [lastSyncedEntryId, setLastSyncedEntryId] = useState<string | null>(
    matchedEntry?.id ?? null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync editor fields when switching writer name to an existing note on this day
  useEffect(() => {
    const nextMatch = dayEntries.find((entry) => isEntryOwnedBy(entry, writer));
    const nextId = nextMatch?.id ?? null;
    if (nextId !== lastSyncedEntryId) {
      setLastSyncedEntryId(nextId);
      setContext(nextMatch?.context ?? '');
      setBody(nextMatch?.body ?? '');
      setPhotos(nextMatch?.photos ?? []);
      setConfirmingDelete(false);
    }
  }, [dayEntries, writer, lastSyncedEntryId]);

  const trimmedWriter = writer.trim();
  const validWriter = isValidAuthorName(writer);
  const savedContext = matchedEntry?.context ?? '';
  const isDirty =
    body !== (matchedEntry?.body ?? '') ||
    context.trim() !== savedContext.trim() ||
    photos.map((p) => p.path).join() !==
      (matchedEntry?.photos ?? []).map((p) => p.path).join();

  const handleFilePick = async (files: FileList | null) => {
    if (!files) return;
    const picked = Array.from(files).slice(0, FOREVER_MAX_PHOTOS - photos.length);
    setBusy('photo');
    try {
      for (const file of picked) {
        const compressed = await compressDiaryImage(file);
        const uploaded = await onUpload(compressed);
        setPhotos((prev) => [...prev, uploaded].slice(0, FOREVER_MAX_PHOTOS));
      }
    } catch {
      onNotify('That photo could not be added. Please try another.', 'error');
    } finally {
      setBusy(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = async () => {
    if (!validWriter) return;
    setBusy('save');
    try {
      await onSave({
        authorName: trimmedWriter,
        entryDate: date,
        context: context.trim(),
        body,
        photoPaths: photos.map((p) => p.path),
      });
      onAuthorChange(trimmedWriter);
      onNotify(matchedEntry ? 'Your page was updated' : 'Your page was saved', 'success');
    } catch {
      onNotify('The page could not be saved. Please try again.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteMine = async () => {
    if (!matchedEntry) return;
    setBusy('delete');
    try {
      await onDelete(matchedEntry.id);
      setConfirmingDelete(false);
      setBody('');
      setContext('');
      setPhotos([]);
    } catch {
      onNotify('The note could not be deleted. Please try again.', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">
          {matchedEntry ? 'Edit your letter' : 'Write how was your day'}
        </h3>

        <div className="flex items-center gap-1.5">
          {matchedEntry && !confirmingDelete && (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              disabled={busy !== null}
              aria-label="Delete your note"
              className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-ink"
            >
              <Trash2 className="size-3.5" />
              Delete note
            </button>
          )}

          {matchedEntry && confirmingDelete && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleDeleteMine()}
                disabled={busy !== null}
                className="rounded-md bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground"
              >
                {busy === 'delete' ? 'Deleting…' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={busy !== null}
                className="rounded-md border border-border px-2 py-1 text-xs font-semibold text-muted-foreground"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onCancelWrite}
            className="rounded-md border border-border px-2 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-ink"
          >
            Back
          </button>
        </div>
      </div>

      <div className="grid gap-1.5 sm:grid-cols-2">
        <label className="flex items-center gap-2 rounded-md border border-border/80 bg-muted/40 px-2.5 py-1 text-sm">
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Writer
          </span>
          <input
            type="text"
            aria-label="Who is writing the letter?"
            maxLength={FOREVER_MAX_NAME_CHARS}
            value={writer}
            onChange={(e) => setWriter(e.target.value)}
            placeholder="Your name"
            className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted-foreground"
          />
        </label>

        <label className="flex items-center gap-2 rounded-md border border-border/80 bg-muted/40 px-2.5 py-1 text-sm">
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Context
          </span>
          <input
            type="text"
            aria-label="What is the context?"
            maxLength={120}
            value={context}
            onChange={(e) => setContext(e.target.value)}
            placeholder="What is it about?"
            className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      <textarea
        aria-label="Your diary entry"
        value={body}
        maxLength={FOREVER_MAX_ENTRY_CHARS}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Write how your day was…"
        className="lined min-h-32 w-full flex-1 resize-none rounded-md bg-transparent px-1 font-hand text-2xl text-ink outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      />

      <div className="flex flex-wrap items-center gap-2">
        {photos.map((photo) => (
          <div
            key={photo.path}
            className="relative h-18 w-18 overflow-hidden rounded-md border border-border bg-muted"
          >
            <img
              src={photo.url}
              alt="Attached memory"
              className="h-full w-full object-contain"
            />
            <button
              type="button"
              aria-label="Remove photo"
              onClick={() =>
                setPhotos((prev) => prev.filter((item) => item.path !== photo.path))
              }
              className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-leather text-foreground"
            >
              <X className="size-3" />
            </button>
          </div>
        ))}

        {photos.length < FOREVER_MAX_PHOTOS && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy !== null}
            className="grid h-18 w-18 place-items-center rounded-md border-2 border-dashed border-border text-xs text-muted-foreground transition-colors hover:bg-muted disabled:opacity-60"
          >
            <span className="grid place-items-center gap-0.5">
              <ImagePlus className="size-4" />
              {busy === 'photo' ? 'Adding…' : 'Photo'}
            </span>
          </button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => void handleFilePick(e.target.files)}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate font-hand text-xl text-primary">
          {trimmedWriter ? `– ${trimmedWriter} ♡` : 'Enter your name above'}
        </span>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={
            busy !== null ||
            !validWriter ||
            !isDirty ||
            (!body.trim() && photos.length === 0)
          }
          className="inline-flex h-9 shrink-0 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
        >
          {busy === 'save' ? 'Saving…' : matchedEntry ? 'Save changes' : 'Save letter'}
        </button>
      </div>
    </div>
  );
}

interface DiaryBookModalProps {
  date: string;
  entries: DiaryEntry[];
  name: string;
  onDate: (isoDate: string) => void;
  onClose: () => void;
  onAuthorChange: (name: string) => void;
  onSave: (input: DiaryEntrySaveInput) => Promise<void>;
  onDelete: (entryId: string) => Promise<void>;
  onUpload: (blob: Blob) => Promise<DiaryPhoto>;
  onNotify: (message: string, kind: 'success' | 'error') => void;
}

export function DiaryBookModal({
  date,
  entries,
  name,
  onDate,
  onClose,
  onAuthorChange,
  onSave,
  onDelete,
  onUpload,
  onNotify,
}: DiaryBookModalProps) {
  const [displayedDate, setDisplayedDate] = useState(date);
  const [leftTab, setLeftTab] = useState<'day' | 'index'>('day');
  const [writingOpen, setWritingOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (date === displayedDate) return;
    const timer = window.setTimeout(() => setDisplayedDate(date), 120);
    return () => window.clearTimeout(timer);
  }, [date, displayedDate]);

  useEffect(() => {
    for (const entry of entries) {
      for (const photo of entry.photos) {
        const preloader = new Image();
        preloader.src = photo.url;
      }
    }
  }, [entries]);

  const dayEntries = getEntriesForDate(entries, displayedDate);
  const indexEntries = useMemo(() => sortDiaryEntriesForIndex(entries), [entries]);
  const navBtnClass =
    'grid size-8 shrink-0 place-items-center rounded-full hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring';

  const confirmDeleteEntry = async (entryId: string) => {
    setDeletingId(entryId);
    try {
      await onDelete(entryId);
      setPendingDeleteId(null);
    } catch {
      onNotify('The note could not be deleted. Please try again.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Our Daily Chapters"
      className="fixed inset-0 z-40 grid place-items-center bg-background/75 p-2 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="book-stage">
        <div className="relative h-[min(92dvh,42rem)] w-[min(96vw,62rem)] rounded-lg bg-leather-deep p-1.5 shadow-[0_30px_80px_rgba(0,0,0,0.6)] sm:p-2.5">
          <div className="book-reveal grid h-full grid-rows-[auto_minmax(0,1fr)] overflow-y-auto rounded-md md:grid-cols-2 md:grid-rows-1 md:overflow-hidden">
            <section className="book-paper-left flex min-h-0 flex-col gap-3 p-4 sm:p-6 md:overflow-y-auto">
              <div className="flex items-center justify-between gap-2 border-b border-border/80 pb-2">
                <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => setLeftTab('day')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      leftTab === 'day'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-ink hover:bg-muted'
                    }`}
                  >
                    <BookOpen className="size-3.5" />
                    Chapter
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeftTab('index')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      leftTab === 'index'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-ink hover:bg-muted'
                    }`}
                  >
                    <List className="size-3.5" />
                    Index ({indexEntries.length})
                  </button>
                </div>

                {leftTab === 'day' && (
                  <input
                    type="date"
                    aria-label="Go to date"
                    value={date}
                    onChange={(e) => {
                      if (e.target.value) onDate(e.target.value);
                    }}
                    className="rounded-md border border-input bg-paper px-2 py-0.5 text-xs text-ink"
                  />
                )}
              </div>

              {leftTab === 'index' ? (
                <div className="flex min-h-0 flex-1 flex-col gap-2">
                  <h2 className="text-lg font-bold">Diary Index</h2>
                  {indexEntries.length === 0 ? (
                    <p className="mt-4 text-center text-base italic text-muted-foreground">
                      No notes have been written yet.
                    </p>
                  ) : (
                    <ul className="grid gap-2 overflow-y-auto pr-1">
                      {indexEntries.map((entry) => {
                        const isConfirming = pendingDeleteId === entry.id;
                        return (
                          <li
                            key={entry.id}
                            className="rounded-lg border border-border/80 bg-muted/25 p-2.5 transition-colors hover:bg-muted/45"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onDate(entry.entryDate);
                                  setLeftTab('day');
                                }}
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span className="text-sm font-bold text-ink">
                                    {formatLongDiaryDate(entry.entryDate)}
                                  </span>
                                  <span className="text-xs font-semibold text-primary">
                                    – {entry.authorName}
                                  </span>
                                </div>
                                {entry.context && (
                                  <p className="mt-0.5 truncate text-xs italic text-muted-foreground">
                                    {entry.context}
                                  </p>
                                )}
                                <p className="mt-1 line-clamp-1 font-hand text-lg text-ink/90">
                                  {entry.body || 'Photo memory'}
                                </p>
                                {entry.photos.length > 0 && (
                                  <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                    <ImageIcon className="size-3" />
                                    {entry.photos.length} photo
                                    {entry.photos.length > 1 ? 's' : ''}
                                  </span>
                                )}
                              </button>

                              {!isConfirming ? (
                                <button
                                  type="button"
                                  aria-label={`Delete note by ${entry.authorName} on ${entry.entryDate}`}
                                  onClick={() => setPendingDeleteId(entry.id)}
                                  className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              ) : (
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={deletingId === entry.id}
                                    onClick={() => void confirmDeleteEntry(entry.id)}
                                    className="rounded bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground"
                                  >
                                    {deletingId === entry.id ? '…' : 'Delete'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteId(null)}
                                    className="rounded border border-border px-1.5 py-0.5 text-xs"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1">
                    <button
                      type="button"
                      className={navBtnClass}
                      aria-label="Previous day"
                      onClick={() => onDate(shiftIsoDate(date, -1))}
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                    <h2 className="truncate text-center text-lg font-bold sm:text-xl">
                      {formatLongDiaryDate(displayedDate)}
                    </h2>
                    <button
                      type="button"
                      className={navBtnClass}
                      aria-label="Next day"
                      onClick={() => onDate(shiftIsoDate(date, 1))}
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  </div>

                  {dayEntries.length === 0 ? (
                    <div className="mt-6 text-center">
                      <p className="text-base italic text-muted-foreground">
                        No notes written for this day yet.
                      </p>
                      {indexEntries.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setLeftTab('index')}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs font-semibold text-ink transition-colors hover:bg-muted"
                        >
                          <List className="size-3.5 text-primary" />
                          Browse {indexEntries.length} saved chapter
                          {indexEntries.length > 1 ? 's' : ''} in Index
                        </button>
                      )}
                    </div>
                  ) : (
                    dayEntries.map((entry) => {
                      const isConfirming = pendingDeleteId === entry.id;
                      return (
                        <article key={entry.id} className="border-t border-border pt-3">
                          <div className="mb-1 flex items-center justify-between gap-2">
                            {entry.context ? (
                              <span className="inline-block rounded-full bg-secondary/70 px-2.5 py-0.5 text-xs font-semibold text-ink">
                                {entry.context}
                              </span>
                            ) : (
                              <span />
                            )}

                            {!isConfirming ? (
                              <button
                                type="button"
                                aria-label={`Delete note by ${entry.authorName}`}
                                onClick={() => setPendingDeleteId(entry.id)}
                                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                              >
                                <Trash2 className="size-3.5" />
                                Delete
                              </button>
                            ) : (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingId === entry.id}
                                  onClick={() => void confirmDeleteEntry(entry.id)}
                                  className="rounded bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground"
                                >
                                  {deletingId === entry.id ? 'Deleting…' : 'Confirm delete'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteId(null)}
                                  className="rounded border border-border px-1.5 py-0.5 text-xs"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </div>

                          {entry.body && (
                            <p className="whitespace-pre-wrap break-words font-hand text-2xl leading-snug">
                              {entry.body}
                            </p>
                          )}
                          {entry.photos.length > 0 && (
                            <div
                              className={`mt-2 grid gap-2 ${
                                entry.photos.length > 1 ? 'grid-cols-2' : ''
                              }`}
                            >
                              {entry.photos.map((photo) => (
                                <img
                                  key={photo.path}
                                  src={photo.url}
                                  alt={`Memory shared by ${entry.authorName}`}
                                  className="max-h-64 w-full rounded-md bg-muted object-contain"
                                />
                              ))}
                            </div>
                          )}
                          <p className="mt-1 text-right font-hand text-xl text-primary">
                            – {entry.authorName} ♡
                            {isEntryOwnedBy(entry, name) && (
                              <span className="ml-2 font-display text-xs text-muted-foreground">
                                (yours)
                              </span>
                            )}
                          </p>
                        </article>
                      );
                    })
                  )}
                </>
              )}
            </section>

            <section className="book-paper flex min-h-0 flex-col p-4 sm:p-6 md:overflow-y-auto">
              {writingOpen ? (
                <DiaryEditorPage
                  key={`${displayedDate}:${name}`}
                  date={displayedDate}
                  dayEntries={dayEntries}
                  name={name}
                  onAuthorChange={onAuthorChange}
                  onSave={onSave}
                  onDelete={onDelete}
                  onUpload={onUpload}
                  onCancelWrite={() => setWritingOpen(false)}
                  onNotify={onNotify}
                />
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center px-3 text-center">
                  <div className="mb-3 grid size-11 place-items-center rounded-full border border-gold bg-secondary/60 text-primary">
                    <PenLine className="size-5" />
                  </div>
                  <h3 className="text-xl font-bold text-ink">How was your day?</h3>
                  <p className="mt-1.5 max-w-xs text-sm text-muted-foreground">
                    Read what happened on this day or open the Index to look back on earlier
                    memories — or write a new letter whenever you like.
                  </p>
                  <button
                    type="button"
                    onClick={() => setWritingOpen(true)}
                    className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
                  >
                    <PenLine className="size-3.5" />
                    Write how was your day
                  </button>
                </div>
              )}
            </section>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close diary"
            className="absolute -top-2 right-0 z-10 grid size-9 place-items-center rounded-full border border-gold bg-leather text-foreground shadow-lg sm:-right-3 sm:-top-3"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
