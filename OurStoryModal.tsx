import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bold,
  BookOpen,
  Check,
  ExternalLink,
  Heart,
  Italic,
  KeyRound,
  Music,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { SCENE_IMAGES } from '../../data/universeConfig';
import type { StoryEntry, StoryEntryDraft, StoryKind } from '../../types/universe';
import {
  checkStoryPassword,
  deleteStoryEntry,
  listStoryEntries,
  saveStoryEntry,
} from '../../utils/mediaStorage';
import {
  clampPageIndex,
  paginateLetterContent,
  parseRichSegments,
  validateStoryEntry,
} from '../../utils/storyFormatting';

interface OurStoryModalProps {
  onClose: () => void;
}

const emptyDraft = (kind: StoryKind): StoryEntryDraft => ({
  kind,
  title: '',
  contributor: '',
  content: '',
  artist: '',
  artwork_url: '',
  listening_url: '',
  status: 'published',
});

function RichText({ text }: { text: string }) {
  const segments = parseRichSegments(text);
  return (
    <>
      {segments.map((seg, idx) => {
        if (seg.type === 'bold') return <strong key={idx}>{seg.value}</strong>;
        if (seg.type === 'italic') return <em key={idx}>{seg.value}</em>;
        return <span key={idx}>{seg.value}</span>;
      })}
    </>
  );
}

export function OurStoryModal({ onClose }: OurStoryModalProps) {
  const [passwordInput, setPasswordInput] = useState('');
  const [unlockedKey, setUnlockedKey] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [openingBook, setOpeningBook] = useState<StoryKind | null>(null);
  const [closingBook, setClosingBook] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);

  const [bookKind, setBookKind] = useState<StoryKind>('letter');
  const [pageIdx, setPageIdx] = useState(0);
  const [batchIdx, setBatchIdx] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const [unsealed, setUnsealed] = useState(false);
  const [turnDir, setTurnDir] = useState(0);
  const [editorDraft, setEditorDraft] = useState<StoryEntryDraft | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StoryEntry | null>(null);
  const [statusNote, setStatusNote] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const pointerStartX = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (deleteTarget) setDeleteTarget(null);
        else if (editorDraft) setEditorDraft(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deleteTarget, editorDraft, onClose]);

  const offset = Math.max(0, Math.trunc(batchIdx)) * 100;

  const queryResult = useMemo(() => {
    if (!unlockedKey) return { entries: [], total: 0 };
    // refreshTick triggers recomputation after writes
    void refreshTick;
    return listStoryEntries({
      kind: bookKind,
      search: searchQuery,
      date: dateFilter,
      offset,
    });
  }, [unlockedKey, bookKind, searchQuery, dateFilter, offset, refreshTick]);

  const pages = useMemo(() => {
    return queryResult.entries.flatMap((entry) =>
      bookKind === 'letter'
        ? paginateLetterContent(entry.content).map((text, part) => ({ entry, text, part }))
        : [{ entry, text: entry.content, part: 0 }]
    );
  }, [queryResult.entries, bookKind]);

  const currentPageIdx = clampPageIndex(pageIdx, pages.length);
  const currentPage = pages[currentPageIdx];

  const goToPage = useCallback(
    (next: number) => {
      setTurnDir(next > currentPageIdx ? 1 : -1);
      setUnsealed(false);
      setPageIdx(clampPageIndex(next, pages.length));
    },
    [currentPageIdx, pages.length]
  );

  function handleUnlockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (checkStoryPassword(passwordInput)) {
      setUnlockedKey(passwordInput.trim());
      setPasswordInput('');
      setErrorMsg('');
    } else {
      setErrorMsg('Not quite, love. Try your key again.');
    }
  }

  function handleOpenBook(kind: StoryKind) {
    setUnsealed(false);
    setStatusNote('');
    if (bookKind !== kind) {
      setBookKind(kind);
      setPageIdx(0);
      setBatchIdx(0);
      setSearchQuery('');
      setDateFilter('');
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setBookOpen(true);
    } else {
      setOpeningBook(kind);
    }
  }

  function handleSaveEntry(status: 'published' | 'draft') {
    if (!editorDraft) return;
    const candidate: StoryEntryDraft = { ...editorDraft, status };
    const validationErr = validateStoryEntry(candidate);
    if (validationErr) {
      setErrorMsg(validationErr);
      return;
    }
    saveStoryEntry(candidate);
    setEditorDraft(null);
    setErrorMsg('');
    setStatusNote('Your memory is safely tucked away.');
    setRefreshTick((t) => t + 1);
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    deleteStoryEntry(deleteTarget.id);
    setDeleteTarget(null);
    setErrorMsg('');
    setStatusNote('Memory removed.');
    setRefreshTick((t) => t + 1);
  }

  function wrapSelectedText(marker: '**' | '*') {
    if (!editorDraft) return;
    const ta = textareaRef.current;
    const start = ta?.selectionStart ?? editorDraft.content.length;
    const end = ta?.selectionEnd ?? start;
    setEditorDraft({
      ...editorDraft,
      content:
        editorDraft.content.slice(0, start) +
        marker +
        editorDraft.content.slice(start, end) +
        marker +
        editorDraft.content.slice(end),
    });
  }

  return (
    <section
      className={`story-world ${unlockedKey ? 'entered' : ''}`}
      aria-label="Our shared library"
      role="dialog"
      aria-modal="true"
    >
      <img
        className="story-room"
        src={SCENE_IMAGES.storyLibraryRoom}
        width={1792}
        height={1008}
        alt="A candlelit library with walnut shelves, blush curtains and flowers"
      />
      <div className="story-vignette" />
      <div className="story-petals" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <i
            key={i}
            style={{
              left: `${i * 8.4}%`,
              animationDelay: `-${i * 1.6}s`,
              animationDuration: `${14 + (i % 5)}s`,
            }}
          />
        ))}
      </div>

      <header className="story-header">
        <button type="button" onClick={onClose} className="story-button subtle">
          <ArrowLeft size={16} /> Back to our universe
        </button>
        <span>
          OUR STORY <Heart size={12} />
        </span>
        <span className="story-header-note">A LITTLE WORLD, JUST FOR US</span>
      </header>

      {!unlockedKey ? (
        <div className="story-gate">
          <div className="gate-ornament">✧</div>
          <p className="story-eyebrow">SOME PLACES BELONG ONLY TO US</p>
          <h1>Our Story</h1>
          <p className="story-subtitle">
            Every word, every melody.
            <br />A little piece of forever.
          </p>
          <form onSubmit={handleUnlockSubmit}>
            <div className="story-password">
              <KeyRound size={17} />
              <input
                aria-label="Story password"
                type="password"
                placeholder="The key to our little world"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                required
              />
              <button type="submit" className="story-button gold">
                Enter <ArrowRight size={16} />
              </button>
            </div>
          </form>
          {errorMsg && (
            <p className="story-error" role="alert">
              {errorMsg}
            </p>
          )}
          <p className="gate-footnote">
            A door to the things we never want to forget. (Key: 1603)
          </p>
        </div>
      ) : !bookOpen ? (
        <main className="story-shelf">
          <p className="story-eyebrow">OUR SHARED LIBRARY</p>
          <h1>
            Where our hearts
            <br />
            <em>leave their stories.</em>
          </h1>
          <p className="story-subtitle">Two books. A thousand little ways to say “us”.</p>
          <div className="physical-books">
            {(['letter', 'song'] as const).map((kind, i) => (
              <button
                key={kind}
                type="button"
                className={`physical-book ${kind} ${openingBook === kind ? 'opening-book' : ''}`}
                onAnimationEnd={() => {
                  if (openingBook === kind) {
                    setOpeningBook(null);
                    setBookOpen(true);
                  }
                }}
                onClick={() => handleOpenBook(kind)}
                aria-label={kind === 'letter' ? 'Open Our Words' : 'Open Our Melodies'}
              >
                <span className="book-spine" />
                <span className="book-paper-edge" />
                <span className="book-cover">
                  <span className="cover-frame" />
                  <span className="cover-small">OUR SHARED LIBRARY · VOL. 0{i + 1}</span>
                  <span className="cover-symbol">
                    {kind === 'letter' ? (
                      <BookOpen size={36} strokeWidth={1} />
                    ) : (
                      <Music size={36} strokeWidth={1} />
                    )}
                  </span>
                  <span className="cover-title">
                    Our
                    <br />
                    {kind === 'letter' ? 'Words' : 'Melodies'}
                  </span>
                  <span className="cover-line" />
                  <span className="cover-description">
                    {kind === 'letter' ? 'Letters from the heart' : 'Songs that sound like us'}
                  </span>
                  <span className="cover-heart">♡</span>
                </span>
                <span className="book-ribbon" />
              </button>
            ))}
          </div>
          <p className="shelf-hint">
            <Sparkles size={15} /> Choose a book. Stay a little while.
          </p>
          <div className="story-bottom">
            ✦ <span>Every page is a place to find each other.</span> ✦
          </div>
        </main>
      ) : (
        <main
          className={`story-reading ${closingBook ? 'closing-book' : ''}`}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget && closingBook) {
              setClosingBook(false);
              setBookOpen(false);
            }
          }}
        >
          <div className="reading-toolbar">
            <button
              type="button"
              className="story-button"
              onClick={() => {
                if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                  setBookOpen(false);
                } else {
                  setClosingBook(true);
                }
                setEditorDraft(null);
              }}
            >
              <ArrowLeft size={14} /> Bookshelf
            </button>
            <span className="reading-title">
              {bookKind === 'letter' ? 'Our Words' : 'Our Melodies'}
            </span>
            <button
              type="button"
              className="story-button gold"
              onClick={() => {
                setEditorDraft(emptyDraft(bookKind));
                setPreviewMode(false);
                setErrorMsg('');
              }}
            >
              <Plus size={15} /> {bookKind === 'letter' ? 'Add New Letter' : 'Add Song'}
            </button>
          </div>

          <div className="story-filters">
            <label className="story-search">
              <Search size={15} />
              <input
                aria-label="Search collection"
                placeholder={bookKind === 'letter' ? 'Find a word, a memory…' : 'Find a song…'}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPageIdx(0);
                  setBatchIdx(0);
                }}
              />
            </label>
            <input
              aria-label="Filter by date"
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPageIdx(0);
                setBatchIdx(0);
              }}
            />
            {(searchQuery || dateFilter) && (
              <button
                type="button"
                className="story-button subtle"
                onClick={() => {
                  setSearchQuery('');
                  setDateFilter('');
                  setPageIdx(0);
                  setBatchIdx(0);
                }}
              >
                Clear filters
              </button>
            )}
          </div>

          <div
            className={`open-book ${bookKind}`}
            onPointerDown={(e) => {
              pointerStartX.current = e.clientX;
            }}
            onPointerUp={(e) => {
              if (pointerStartX.current !== null && Math.abs(e.clientX - pointerStartX.current) > 65) {
                goToPage(currentPageIdx + (e.clientX < pointerStartX.current ? 1 : -1));
              }
              pointerStartX.current = null;
            }}
          >
            <div className="book-binding" />

            <article className="paper-page page-left">
              <span className="page-eyebrow">
                {bookKind === 'letter' ? 'WORDS WE KEEP' : 'THE SOUNDTRACK OF US'}
              </span>
              <h2>
                {currentPage?.entry.title ??
                  (bookKind === 'letter' ? 'The first page is yours.' : 'A melody is waiting.')}
              </h2>

              {currentPage ? (
                <>
                  <div className="page-divider">✧</div>
                  {bookKind === 'song' ? (
                    <div className="song-art">
                      {currentPage.entry.artwork_url ? (
                        <img
                          src={currentPage.entry.artwork_url}
                          alt={`${currentPage.entry.title} official video artwork`}
                          width={480}
                          height={360}
                          loading="lazy"
                        />
                      ) : (
                        <Music size={70} />
                      )}
                      <span className="record-center">♪</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={`letter-envelope ${unsealed ? 'unsealed' : ''}`}
                      onClick={() => setUnsealed(true)}
                      aria-label="Open letter envelope"
                    >
                      <span className="envelope-flap" />
                      <span className="wax-seal">♡</span>
                      <span>
                        {unsealed ? 'A little piece of my heart' : 'Break the seal, love'}
                      </span>
                    </button>
                  )}
                  <p className="page-author">
                    {bookKind === 'song'
                      ? currentPage.entry.artist
                      : `With love, ${currentPage.entry.contributor}`}
                  </p>
                  <p className="page-date">
                    {new Date(currentPage.entry.created_at).toLocaleString('en-GB', {
                      dateStyle: 'long',
                      timeStyle: 'short',
                    })}
                  </p>
                </>
              ) : (
                <>
                  <div className="empty-ornament">
                    <BookOpen size={45} strokeWidth={1} />
                  </div>
                  <p>
                    Some feelings deserve a page of their own.
                    <br />
                    {bookKind === 'letter'
                      ? 'Write the first letter to begin our collection.'
                      : 'Add a song to begin our soundtrack.'}
                  </p>
                  <button
                    type="button"
                    className="paper-button"
                    onClick={() => {
                      setEditorDraft(emptyDraft(bookKind));
                      setPreviewMode(false);
                      setErrorMsg('');
                    }}
                  >
                    {bookKind === 'letter' ? 'Write our first letter' : 'Add our first song'}{' '}
                    <ArrowRight size={14} />
                  </button>
                </>
              )}
              <span className="page-corner">♡</span>
            </article>

            <article
              key={`${currentPage?.entry.id ?? 'empty'}-${currentPageIdx}-${turnDir}`}
              className={`paper-page page-right turn-${turnDir}`}
            >
              <span className="page-eyebrow">
                {currentPage?.entry.status === 'draft'
                  ? 'SHARED DRAFT · VISIBLE TO EVERYONE WITH THE KEY'
                  : bookKind === 'letter'
                    ? 'A LETTER, A LITTLE FOREVER'
                    : 'A MEMORY IN A MELODY'}
              </span>

              {currentPage ? (
                <>
                  <div
                    className={`letter-body ${bookKind === 'letter' && !unsealed ? 'sealed' : ''}`}
                  >
                    <RichText
                      text={currentPage.text || 'A song for the moments words cannot hold.'}
                    />
                  </div>
                  {bookKind === 'letter' && !unsealed && (
                    <p className="seal-prompt">Open the envelope to unfold this letter.</p>
                  )}
                  {bookKind === 'song' && currentPage.entry.listening_url && (
                    <a
                      className="paper-button"
                      href={currentPage.entry.listening_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Listen on{' '}
                      {currentPage.entry.listening_url.includes('spotify') ? 'Spotify' : 'YouTube'}{' '}
                      <ExternalLink size={14} />
                    </a>
                  )}
                  <p className="page-author">
                    {bookKind === 'song'
                      ? `Added with love by ${currentPage.entry.contributor}`
                      : 'Forever tucked between these pages.'}
                  </p>
                  <div className="page-actions">
                    <button
                      type="button"
                      aria-label="Edit entry"
                      onClick={() => {
                        setEditorDraft({ ...currentPage.entry });
                        setPreviewMode(false);
                        setErrorMsg('');
                      }}
                    >
                      <Pencil size={14} /> Edit
                    </button>
                    <button
                      type="button"
                      aria-label="Delete entry"
                      onClick={() => setDeleteTarget(currentPage.entry)}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3>
                    Our story is still
                    <br />
                    being written.
                  </h3>
                  <p className="empty-message">
                    No made-up letters. Just space for your real memories.
                  </p>
                </>
              )}

              <span className="page-number">{String(currentPageIdx + 1).padStart(2, '0')}</span>
            </article>
          </div>

          <div className="page-navigation">
            <button
              type="button"
              className="story-button"
              aria-label="Previous page"
              disabled={currentPageIdx === 0}
              onClick={() => goToPage(currentPageIdx - 1)}
            >
              <ArrowLeft size={16} />
            </button>
            <span>
              {pages.length ? `${currentPageIdx + 1} / ${pages.length}` : 'The beginning of our story'}
              <small>Drag or swipe to turn a page</small>
            </span>
            <button
              type="button"
              className="story-button"
              aria-label="Next page"
              disabled={currentPageIdx >= pages.length - 1}
              onClick={() => goToPage(currentPageIdx + 1)}
            >
              <ArrowRight size={16} />
            </button>
          </div>

          {queryResult.total > 100 && (
            <div className="page-navigation">
              <button
                type="button"
                className="story-button"
                disabled={!offset}
                onClick={() => {
                  setBatchIdx((b) => Math.max(0, b - 1));
                  setPageIdx(0);
                }}
              >
                Earlier entries
              </button>
              <button
                type="button"
                className="story-button"
                disabled={offset + 100 >= queryResult.total}
                onClick={() => {
                  setBatchIdx((b) => b + 1);
                  setPageIdx(0);
                }}
              >
                More entries
              </button>
            </div>
          )}

          {bookKind === 'song' && (
            <p className="collection-note">
              These are starter songs. Add the melodies that become your memories.
              <br />
              Artwork is from official videos; music opens at its official destination.
            </p>
          )}
          <p className="shared-notice">
            One shared collection. Anyone with the key can edit every memory. Drafts are shared, not
            private.
          </p>
          {statusNote && (
            <p role="status" className="story-success">
              <Check size={14} /> {statusNote}
            </p>
          )}
        </main>
      )}

      {editorDraft && (
        <div className="story-modal">
          <section
            role="dialog"
            aria-modal="true"
            aria-label={editorDraft.kind === 'letter' ? 'Letter editor' : 'Song editor'}
            className="story-editor"
          >
            <header>
              <h2>
                {previewMode
                  ? 'A little preview'
                  : editorDraft.kind === 'letter'
                    ? 'Words from the heart'
                    : 'A melody to remember'}
              </h2>
              <button
                type="button"
                aria-label="Close editor"
                onClick={() => setEditorDraft(null)}
              >
                <X size={20} />
              </button>
            </header>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setErrorMsg('');
                handleSaveEntry('published');
              }}
            >
              {previewMode ? (
                <div className="editor-preview">
                  <h3>{editorDraft.title || 'Your title'}</h3>
                  <RichText text={editorDraft.content} />
                </div>
              ) : (
                <>
                  <label>
                    Title
                    <input
                      required
                      maxLength={200}
                      value={editorDraft.title}
                      onChange={(e) => setEditorDraft({ ...editorDraft, title: e.target.value })}
                    />
                  </label>
                  <label>
                    Your name
                    <input
                      required
                      maxLength={100}
                      value={editorDraft.contributor}
                      onChange={(e) =>
                        setEditorDraft({ ...editorDraft, contributor: e.target.value })
                      }
                    />
                  </label>
                  {editorDraft.kind === 'song' && (
                    <>
                      <label>
                        Artist
                        <input
                          required
                          value={editorDraft.artist}
                          onChange={(e) =>
                            setEditorDraft({ ...editorDraft, artist: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Official Spotify or YouTube link
                        <input
                          type="url"
                          required
                          value={editorDraft.listening_url}
                          onChange={(e) =>
                            setEditorDraft({ ...editorDraft, listening_url: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Artwork URL (optional)
                        <input
                          type="url"
                          value={editorDraft.artwork_url}
                          onChange={(e) =>
                            setEditorDraft({ ...editorDraft, artwork_url: e.target.value })
                          }
                        />
                      </label>
                    </>
                  )}
                  <label>
                    {editorDraft.kind === 'letter' ? 'Your letter' : 'The memory behind this song'}
                    <div className="rich-toolbar">
                      <button
                        type="button"
                        aria-label="Bold selected text"
                        onClick={() => wrapSelectedText('**')}
                      >
                        <Bold size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label="Italic selected text"
                        onClick={() => wrapSelectedText('*')}
                      >
                        <Italic size={15} />
                      </button>
                      <span>Select text to add emphasis</span>
                    </div>
                    <textarea
                      ref={textareaRef}
                      aria-label={
                        editorDraft.kind === 'letter'
                          ? 'Your letter'
                          : 'The memory behind this song'
                      }
                      rows={editorDraft.kind === 'letter' ? 8 : 3}
                      value={editorDraft.content}
                      onChange={(e) =>
                        setEditorDraft({ ...editorDraft, content: e.target.value })
                      }
                    />
                  </label>
                </>
              )}

              {errorMsg && (
                <p role="alert" className="story-error">
                  {errorMsg}
                </p>
              )}

              <footer>
                <button
                  type="button"
                  className="story-button"
                  onClick={() => setPreviewMode((p) => !p)}
                >
                  {previewMode ? 'Back to editing' : 'Preview'}
                </button>
                {editorDraft.kind === 'letter' && (
                  <button
                    type="button"
                    className="story-button"
                    onClick={() => handleSaveEntry('draft')}
                  >
                    Save Shared Draft
                  </button>
                )}
                <button type="submit" className="story-button gold">
                  {editorDraft.kind === 'letter' ? 'Publish' : 'Save Song'}
                </button>
              </footer>
              <p className="shared-notice">
                No private drafts: this library is shared by everyone with its key.
              </p>
            </form>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div className="story-modal">
          <section
            className="story-editor delete-dialog"
            role="alertdialog"
            aria-label="Delete memory"
          >
            <h2>Let this memory go?</h2>
            <p>“{deleteTarget.title}” will be removed for everyone.</p>
            <footer>
              <button
                type="button"
                className="story-button"
                onClick={() => setDeleteTarget(null)}
              >
                Keep it
              </button>
              <button
                type="button"
                className="story-button gold"
                onClick={handleDeleteConfirm}
              >
                Delete memory
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
