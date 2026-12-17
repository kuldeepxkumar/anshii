import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LIB_ADMIN_CODE, PDF_ADDED_MEMORIES } from '../../data/memories';
import { SOFT_SONGS } from '../../data/universeConfig';
import type { AlbumPage, LibraryState, MemoryItem } from '../../types/universe';
import { buildIntelligentPages } from '../../utils/albumLayout';
import {
  deleteMediaDataUrl,
  hydrateLibraryMedia,
  loadLibraryStateSync,
  putMediaDataUrl,
  saveLibraryStateSync,
} from '../../utils/mediaStorage';

type LibraryMode = 'closed' | 'album' | 'toc' | 'favs' | 'songs' | 'admin';

interface OurLittleLibraryProps {
  onClose: () => void;
}

const ADDED_MEMORY_IDS = new Set(PDF_ADDED_MEMORIES.map((m) => m.id));

export function OurLittleLibrary({ onClose }: OurLittleLibraryProps) {
  const [libState, setLibState] = useState<LibraryState>(() => loadLibraryStateSync());
  const [mode, setMode] = useState<LibraryMode>('closed');
  const [activeTab, setActiveTab] = useState<'album' | 'toc' | 'favs' | 'songs' | 'admin'>('album');
  const [currentPageIdx, setCurrentPageIdx] = useState(0);
  const [isOpeningCover, setIsOpeningCover] = useState(false);
  const [flipState, setFlipState] = useState<{
    dir: 1 | -1;
    go: boolean;
    frontPage?: AlbumPage;
    backPage?: AlbumPage;
  } | null>(null);

  const [slideshowOn, setSlideshowOn] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(-1);
  const [viewerZoom, setViewerZoom] = useState(1);

  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminPin, setAdminPin] = useState('');
  const [adminErr, setAdminErr] = useState('');
  const [showAddSongForm, setShowAddSongForm] = useState(false);
  const [newSongTitle, setNewSongTitle] = useState('');
  const [newSongArtist, setNewSongArtist] = useState('');
  const [newSongNote, setNewSongNote] = useState('');
  const [manageToast, setManageToast] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);
  const [audioVolume, setAudioVolume] = useState(0.55);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const bgAudioRef = useRef<HTMLAudioElement | null>(null);
  const dragStartXRef = useRef<number | null>(null);

  // Hydrate user-uploaded photos/audio from IndexedDB
  useEffect(() => {
    let active = true;
    hydrateLibraryMedia(loadLibraryStateSync()).then((hydrated) => {
      if (active) setLibState(hydrated);
    });
    return () => {
      active = false;
    };
  }, []);

  // Ambient particles (memoized once so they don't jump on state updates)
  const ambientPetals = useMemo(
    () =>
      Array.from({ length: 16 }, () => ({
        left: `${Math.random() * 100}%`,
        duration: `${10 + Math.random() * 10}s`,
        delay: `${-Math.random() * 14}s`,
        dx: `${Math.random() * 120 - 60}px`,
      })),
    []
  );
  const ambientSparkles = useMemo(
    () =>
      Array.from({ length: 26 }, () => ({
        left: `${Math.random() * 100}%`,
        top: `${Math.random() * 100}%`,
        duration: `${2.2 + Math.random() * 3.5}s`,
        delay: `${-Math.random() * 4}s`,
      })),
    []
  );

  const pages = useMemo(
    () => buildIntelligentPages(libState.memories, ADDED_MEMORY_IDS),
    [libState.memories]
  );

  const updateAndSave = useCallback((updater: (prev: LibraryState) => LibraryState) => {
    setLibState((prev) => {
      const next = updater(prev);
      saveLibraryStateSync(next);
      return next;
    });
  }, []);

  // Persistent Library background audio
  useEffect(() => {
    const audio = new Audio();
    audio.loop = true;
    audio.volume = 0.55;
    bgAudioRef.current = audio;
    return () => {
      audio.pause();
      audio.currentTime = 0;
    };
  }, []);

  const audioSrc = libState.customAudioSrc || SOFT_SONGS[0]?.src || '';
  useEffect(() => {
    const audio = bgAudioRef.current;
    if (!audio || !audioSrc) return;
    if (audio.src !== new URL(audioSrc, window.location.href).href) {
      const wasPlaying = !audio.paused;
      audio.src = audioSrc;
      if (wasPlaying) audio.play().catch(() => {});
    }
  }, [audioSrc]);

  // Responsive viewport listener
  useEffect(() => {
    let timer: number | undefined;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setIsMobile(window.innerWidth < 768);
      }, 120);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const normalizedPageIdx = useMemo(() => {
    let idx = currentPageIdx;
    if (!isMobile && idx % 2 === 1) idx = Math.max(0, idx - 1);
    if (idx >= pages.length) idx = Math.max(0, pages.length - 1);
    return idx;
  }, [currentPageIdx, isMobile, pages.length]);

  const turnPage = useCallback(
    (dir: 1 | -1) => {
      if (flipState) return;
      const step = isMobile ? 1 : 2;
      const nextIdx = normalizedPageIdx + dir * step;
      if (nextIdx < 0 || nextIdx >= pages.length) return;

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        setCurrentPageIdx(nextIdx);
        return;
      }

      const frontPage =
        dir > 0
          ? isMobile
            ? pages[normalizedPageIdx]
            : pages[normalizedPageIdx + 1]
          : isMobile
            ? pages[normalizedPageIdx]
            : pages[normalizedPageIdx];
      const backPage =
        dir > 0
          ? isMobile
            ? pages[nextIdx]
            : pages[nextIdx]
          : isMobile
            ? pages[nextIdx]
            : pages[nextIdx + 1];

      setFlipState({ dir, go: false, frontPage, backPage });
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFlipState((prev) => (prev ? { ...prev, go: true } : null));
        });
      });

      window.setTimeout(() => {
        setCurrentPageIdx(nextIdx);
        setFlipState(null);
      }, 700);
    },
    [flipState, isMobile, normalizedPageIdx, pages]
  );

  // Slideshow timer
  useEffect(() => {
    if (!slideshowOn) return;
    const id = window.setInterval(() => {
      const step = isMobile ? 1 : 2;
      if (normalizedPageIdx + step < pages.length) {
        turnPage(1);
      } else {
        setCurrentPageIdx(0);
      }
    }, 4200);
    return () => window.clearInterval(id);
  }, [slideshowOn, isMobile, normalizedPageIdx, pages.length, turnPage]);

  const closeLibrary = useCallback(() => {
    setSlideshowOn(false);
    const audio = bgAudioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    if (document.fullscreenElement === rootRef.current) {
      document.exitFullscreen?.().catch(() => {});
    }
    onClose();
  }, [onClose]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (viewerIndex >= 0) {
        if (e.key === 'Escape') setViewerIndex(-1);
        else if (e.key === 'ArrowRight' && viewerIndex < libState.memories.length - 1) {
          setViewerIndex((i) => i + 1);
          setViewerZoom(1);
        } else if (e.key === 'ArrowLeft' && viewerIndex > 0) {
          setViewerIndex((i) => i - 1);
          setViewerZoom(1);
        }
        return;
      }
      if (e.key === 'Escape') closeLibrary();
      else if (mode === 'album' && e.key === 'ArrowRight') turnPage(1);
      else if (mode === 'album' && e.key === 'ArrowLeft') turnPage(-1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewerIndex, libState.memories.length, mode, turnPage, closeLibrary]);

  function toggleFav(memId: string) {
    updateAndSave((prev) => ({
      ...prev,
      memories: prev.memories.map((m) => (m.id === memId ? { ...m, fav: !m.fav } : m)),
    }));
  }

  function toggleBookmark(pageNum: number) {
    updateAndSave((prev) => {
      const exists = prev.bookmarks.includes(pageNum);
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((n) => n !== pageNum)
          : [...prev.bookmarks, pageNum],
      };
    });
  }

  function openPhotoViewerById(memId: string) {
    const idx = libState.memories.findIndex((m) => m.id === memId);
    setViewerIndex(idx >= 0 ? idx : 0);
    setViewerZoom(1);
  }

  function triggerOpenAlbum() {
    if (isOpeningCover) return;
    setIsOpeningCover(true);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(
      () => {
        setIsOpeningCover(false);
        setMode('album');
      },
      reduced ? 120 : 1050
    );
  }

  function handleAddPhotos(files: FileList | null) {
    if (!files?.length) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl) return;
        const img = new Image();
        img.onload = () => {
          const ratio = +(img.width / img.height).toFixed(3);
          const orient = ratio > 1.15 ? 'landscape' : ratio < 0.87 ? 'portrait' : 'square';
          const newId = `memory-${Date.now()}-${Math.floor(Math.random() * 999)}`;
          const mediaKey = `img-${newId}`;
          void putMediaDataUrl(mediaKey, dataUrl);
          const item: MemoryItem = {
            id: newId,
            title: file.name.replace(/\.[^.]+$/, ''),
            caption: '',
            date: '',
            location: '',
            note: '',
            w: img.width,
            h: img.height,
            ratio,
            orient,
            fav: false,
            src: dataUrl,
            customMediaId: mediaKey,
          };
          updateAndSave((prev) => ({
            ...prev,
            memories: [...prev.memories, item],
          }));
          setManageToast(`Added "${item.title}" to the album.`);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function handleReplaceAudio(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const audioKey = `audio-${Date.now()}`;
      void putMediaDataUrl(audioKey, dataUrl);
      const name = file.name.replace(/\.[^.]+$/, '');
      updateAndSave((prev) => ({
        ...prev,
        customAudioSrc: dataUrl,
        customAudioName: name,
        customAudioId: audioKey,
      }));
      setManageToast(`Updated background music to "${name}".`);
    };
    reader.readAsDataURL(file);
  }

  function handleAddSongSubmit(e: React.FormEvent) {
    e.preventDefault();
    const title = newSongTitle.trim();
    if (!title) return;
    const artist = newSongArtist.trim();
    const note = newSongNote.trim();
    const q = encodeURIComponent(`${title} ${artist}`.trim());
    updateAndSave((prev) => ({
      ...prev,
      songs: [
        ...prev.songs,
        {
          id: `song-${Date.now()}`,
          title,
          artist,
          note,
          spotify: `https://open.spotify.com/search/${q}`,
          youtube: `https://www.youtube.com/results?search_query=${q}`,
        },
      ],
    }));
    setNewSongTitle('');
    setNewSongArtist('');
    setNewSongNote('');
    setShowAddSongForm(false);
    setManageToast(`Added "${title}" to Favourite Songs!`);
  }

  function renderPage(page: AlbumPage | undefined, sideClass: string) {
    if (!page) {
      return (
        <div className={`lib-page ${sideClass}`}>
          <div className="lib-page-frame" />
          <div
            className="lib-page-body"
            style={{ alignItems: 'center', textAlign: 'center', color: '#9d7386', fontStyle: 'italic' }}
          >
            <div>
              <div style={{ fontSize: '2rem', color: '#d69bb4' }}>♡</div>
              <p>More memories to be written together…</p>
            </div>
          </div>
        </div>
      );
    }

    const isBm = libState.bookmarks.includes(page.pageNum);

    return (
      <div className={`lib-page ${sideClass}`}>
        <div className="lib-page-frame" />
        <div className="lib-page-head">
          <h4 className="lib-page-heading">{page.heading}</h4>
          <span className="lib-page-decor">✦ ♡ ✦</span>
        </div>
        <div className="lib-page-body">
          <div className={`lib-layout lib-layout-${page.layout}`}>
            {page.items.map((mem, k) => {
              const tilt =
                page.layout === 'four' || page.layout === 'three'
                  ? ((k % 2 === 0 ? -1 : 1) * (0.8 + (k % 3) * 0.4)).toFixed(1)
                  : null;
              return (
                <div
                  key={mem.id}
                  className="lib-photo-card"
                  style={tilt ? { transform: `rotate(${tilt}deg)` } : undefined}
                  role="button"
                  tabIndex={0}
                  aria-label={`View ${mem.title}`}
                  onClick={() => openPhotoViewerById(mem.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openPhotoViewerById(mem.id);
                    }
                  }}
                >
                  <button
                    type="button"
                    className={`lib-fav-pill ${mem.fav ? 'on' : ''}`}
                    aria-label={`Toggle favourite for ${mem.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFav(mem.id);
                    }}
                  >
                    {mem.fav ? '♥' : '♡'}
                  </button>
                  <div className="lib-photo-img-wrap">
                    <img src={mem.src} alt={mem.title} loading="lazy" />
                  </div>
                  <div className="lib-photo-meta">
                    <span className="lib-photo-title">{mem.title}</span>
                    {mem.date && <span className="lib-photo-cap">{mem.date}</span>}
                  </div>
                  {mem.caption && <div className="lib-photo-cap">{mem.caption}</div>}
                </div>
              );
            })}
          </div>
        </div>
        <div className="lib-page-foot">
          <span>
            Page {page.pageNum} of {pages.length}
          </span>
          <button
            type="button"
            className={`lib-bm-btn ${isBm ? 'on' : ''}`}
            aria-label={`Bookmark page ${page.pageNum}`}
            onClick={(e) => {
              e.stopPropagation();
              toggleBookmark(page.pageNum);
            }}
          >
            {isBm ? '🔖 Bookmarked' : '🔖 Bookmark'}
          </button>
        </div>
      </div>
    );
  }

  const step = isMobile ? 1 : 2;
  const canPrev = normalizedPageIdx > 0;
  const canNext = normalizedPageIdx + step < pages.length;
  const pageLabel = isMobile
    ? `Page ${normalizedPageIdx + 1} / ${pages.length}`
    : `Pages ${normalizedPageIdx + 1}${
        pages[normalizedPageIdx + 1] ? `–${normalizedPageIdx + 2}` : ''
      } / ${pages.length}`;

  const favMemories = libState.memories.filter((m) => m.fav);
  const viewerMem = viewerIndex >= 0 ? libState.memories[viewerIndex] : null;

  return (
    <div
      ref={rootRef}
      className="lib-root"
      role="dialog"
      aria-modal="true"
      aria-label="Our Little Library"
    >
      <div className="lib-ambient" aria-hidden="true">
        {ambientPetals.map((p, i) => (
          <span
            key={`p-${i}`}
            className="lib-petal"
            style={
              {
                left: p.left,
                animationDuration: p.duration,
                animationDelay: p.delay,
                '--dx': p.dx,
              } as React.CSSProperties
            }
          />
        ))}
        {ambientSparkles.map((s, i) => (
          <span
            key={`s-${i}`}
            className="lib-sparkle"
            style={{
              left: s.left,
              top: s.top,
              animationDuration: s.duration,
              animationDelay: s.delay,
            }}
          />
        ))}
        <div className="lib-candle" style={{ left: '6%' }} />
        <div className="lib-candle" style={{ right: '6%' }} />
      </div>

      <div className="lib-top">
        <div className="lib-top-left">
          <button type="button" className="lib-btn" id="libExit" aria-label="Back to doors" onClick={closeLibrary}>
            ← Doors
          </button>
          <span className="lib-brand">Our Little Library ♡</span>
        </div>

        <div className="lib-top-center">
          {(
            [
              ['album', '📖 Album'],
              ['toc', '📑 Index'],
              ['favs', '♥ Favourites'],
              ['songs', '♪ Favourite Songs'],
              ['admin', '⚙ Manage'],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              className={`lib-btn ${activeTab === tabKey ? 'active' : ''}`}
              onClick={() => {
                setSlideshowOn(false);
                setActiveTab(tabKey);
                if (tabKey === 'album') {
                  setMode((prev) => (prev === 'closed' ? 'closed' : 'album'));
                } else {
                  setMode(tabKey);
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="lib-top-right">
          <div className="lib-audio-bar" aria-label="Library background music">
            <button
              type="button"
              className="lib-btn"
              id="libPlayBtn"
              style={{ padding: '.24rem .55rem' }}
              aria-label="Play or pause background music"
              onClick={() => {
                const audio = bgAudioRef.current;
                if (!audio) return;
                if (audio.paused) {
                  audio
                    .play()
                    .then(() => setAudioPlaying(true))
                    .catch(() => {});
                } else {
                  audio.pause();
                  setAudioPlaying(false);
                }
              }}
            >
              {audioPlaying ? '❚❚' : '▶'}
            </button>
            <button
              type="button"
              className="lib-btn"
              id="libMuteBtn"
              style={{ padding: '.24rem .5rem' }}
              aria-label="Mute or unmute"
              onClick={() => {
                const audio = bgAudioRef.current;
                if (!audio) return;
                audio.muted = !audio.muted;
                setAudioMuted(audio.muted);
              }}
            >
              {audioMuted ? '🔇' : '🔊'}
            </button>
            <input
              type="range"
              id="libVol"
              min={0}
              max={1}
              step={0.05}
              value={audioVolume}
              aria-label="Music volume"
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                setAudioVolume(val);
                if (bgAudioRef.current) bgAudioRef.current.volume = val;
              }}
            />
            <span className="lib-audio-title" id="libAudioName">
              {libState.customAudioName || 'Moonlight ♡'}
            </span>
          </div>
          <button
            type="button"
            className="lib-btn"
            id="libFsBtn"
            aria-label="Toggle full screen"
            onClick={() => {
              if (!document.fullscreenElement) {
                rootRef.current?.requestFullscreen?.().catch(() => {});
              } else {
                document.exitFullscreen?.().catch(() => {});
              }
            }}
          >
            ⛶
          </button>
        </div>
      </div>

      <div className="lib-stage">
        {mode === 'closed' && (
          <>
            <div className="lib-table-glow" />
            <div className={`lib-closed-wrap ${isOpeningCover ? 'opening' : ''}`}>
              <div
                className={`lib-book-closed ${isOpeningCover ? 'opening' : ''}`}
                id="libClosedBook"
                role="button"
                tabIndex={0}
                aria-label="Open Our Memories photo album"
                onClick={triggerOpenAlbum}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerOpenAlbum();
                  }
                }}
              >
                <div className="lib-open-glow" />
                <div className="lib-spine-closed" />
                <div className="lib-pages-edge" />
                <div className="lib-cover-front">
                  <div className="lib-cover-border" />
                  <div className="lib-cover-heart">♡</div>
                  <h2 className="lib-cover-title">Our Memories</h2>
                  <p className="lib-cover-sub">A little book of us ♡</p>
                  <span className="lib-cover-cta">Click to open album</span>
                </div>
              </div>
              <p
                style={{
                  margin: 0,
                  color: '#e7c9da',
                  fontStyle: 'italic',
                  fontSize: '1.02rem',
                  textAlign: 'center',
                }}
              >
                {libState.memories.length} personal photographs • {pages.length} handcrafted pages
              </p>
            </div>
          </>
        )}

        {mode === 'album' && (
          <>
            <div className="lib-table-glow" />
            <div className="lib-album-shell">
              <div
                className="lib-book-viewport"
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest('button')) return;
                  dragStartXRef.current = e.clientX;
                }}
                onPointerUp={(e) => {
                  if (dragStartXRef.current === null) return;
                  const dx = e.clientX - dragStartXRef.current;
                  dragStartXRef.current = null;
                  if (dx < -55) turnPage(1);
                  else if (dx > 55) turnPage(-1);
                }}
              >
                <div className="lib-book-spread">
                  {isMobile ? (
                    renderPage(pages[normalizedPageIdx], 'lib-page-right')
                  ) : (
                    <>
                      {renderPage(pages[normalizedPageIdx], 'lib-page-left')}
                      {renderPage(pages[normalizedPageIdx + 1], 'lib-page-right')}
                      <div className="lib-spine-center" />
                    </>
                  )}

                  {flipState && (
                    <div
                      className={`lib-flip-sheet ${
                        flipState.dir > 0 ? 'dir-next' : 'dir-prev'
                      } ${flipState.go ? 'go' : ''}`}
                    >
                      <div className="lib-flip-face">
                        {renderPage(
                          flipState.frontPage,
                          flipState.dir > 0 ? 'lib-page-right' : 'lib-page-left'
                        )}
                      </div>
                      <div className="lib-flip-face lib-flip-back">
                        {renderPage(
                          flipState.backPage,
                          flipState.dir > 0 ? 'lib-page-left' : 'lib-page-right'
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="lib-controls">
                <button
                  type="button"
                  className="lib-btn"
                  id="libCoverBtn"
                  onClick={() => {
                    setSlideshowOn(false);
                    setMode('closed');
                  }}
                >
                  📕 Cover
                </button>
                <button
                  type="button"
                  className="lib-btn"
                  id="libPrevBtn"
                  disabled={!canPrev}
                  onClick={() => {
                    setSlideshowOn(false);
                    turnPage(-1);
                  }}
                >
                  ◀ Prev
                </button>
                <span className="lib-page-ind">{pageLabel}</span>
                <button
                  type="button"
                  className="lib-btn"
                  id="libNextBtn"
                  disabled={!canNext}
                  onClick={() => {
                    setSlideshowOn(false);
                    turnPage(1);
                  }}
                >
                  Next ▶
                </button>
                <button
                  type="button"
                  className={`lib-btn ${slideshowOn ? 'active' : ''}`}
                  id="libSlideBtn"
                  onClick={() => setSlideshowOn((s) => !s)}
                >
                  {slideshowOn ? '❚❚ Stop Slideshow' : '▶ Slideshow'}
                </button>
              </div>
            </div>
          </>
        )}

        {mode === 'toc' && (
          <div className="lib-panel">
            <h3>Memory Index &amp; Bookmarks</h3>
            <p className="sub">Jump directly to any page in your album.</p>
            <div
              style={{
                marginBottom: '1rem',
                display: 'flex',
                gap: '.45rem',
                flexWrap: 'wrap',
                alignItems: 'center',
              }}
            >
              <strong style={{ color: '#f6d3b3', marginRight: '.3rem' }}>Bookmarks:</strong>
              {libState.bookmarks.length ? (
                [...libState.bookmarks]
                  .sort((a, b) => a - b)
                  .map((n) => (
                    <button
                      key={n}
                      type="button"
                      className="lib-btn"
                      onClick={() => {
                        const idx = n - 1;
                        setCurrentPageIdx(isMobile ? idx : idx % 2 === 0 ? idx : idx - 1);
                        setMode('album');
                        setActiveTab('album');
                      }}
                    >
                      🔖 Page {n}
                    </button>
                  ))
              ) : (
                <span style={{ color: '#c8a8bc', fontStyle: 'italic' }}>
                  No bookmarked pages yet — click Bookmark on any page.
                </span>
              )}
            </div>
            <div className="lib-grid-cards" id="libTocGrid">
              {pages.map((pg, idx) => (
                <button
                  key={pg.pageNum}
                  type="button"
                  className="lib-mini-card"
                  style={{ textAlign: 'left' }}
                  onClick={() => {
                    setCurrentPageIdx(isMobile ? idx : idx % 2 === 0 ? idx : idx - 1);
                    setMode('album');
                    setActiveTab('album');
                  }}
                >
                  {pg.items[0] && (
                    <img src={pg.items[0].src} alt={pg.heading} loading="lazy" />
                  )}
                  <b style={{ color: '#fde8df' }}>
                    Page {pg.pageNum} — {pg.heading}
                  </b>
                  <small style={{ color: '#d6b6ca' }}>
                    {pg.items.length} photo{pg.items.length > 1 ? 's' : ''} • {pg.layout} layout
                  </small>
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'favs' && (
          <div className="lib-panel">
            <h3>Favourite Photographs ♥</h3>
            <p className="sub">
              {favMemories.length} treasured memor{favMemories.length === 1 ? 'y' : 'ies'} marked
              with a heart.
            </p>
            <div className="lib-grid-cards" id="libFavGrid">
              {!favMemories.length ? (
                <p style={{ color: '#d6b6ca', fontStyle: 'italic' }}>
                  Tap the ♡ on any photograph in the album to collect your favourites here.
                </p>
              ) : (
                favMemories.map((mem) => (
                  <button
                    key={mem.id}
                    type="button"
                    className="lib-mini-card"
                    style={{ textAlign: 'left' }}
                    onClick={() => openPhotoViewerById(mem.id)}
                  >
                    <img src={mem.src} alt={mem.title} loading="lazy" />
                    <b style={{ color: '#fde8df' }}>{mem.title}</b>
                    {mem.caption && <small style={{ color: '#d6b6ca' }}>{mem.caption}</small>}
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {mode === 'songs' && (
          <div className="lib-panel">
            <h3>Favourite Songs ♪</h3>
            <p className="sub">Our personal music corner — open any track on Spotify or YouTube.</p>
            <div className="lib-song-list" id="libSongList">
              {libState.songs.map((s, i) => (
                <div key={s.id} className="lib-song-card">
                  <div className="lib-song-art">{['♪', '♫', '♡'][i % 3]}</div>
                  <div className="lib-song-info">
                    <b>{s.title}</b>
                    <small>{s.artist}</small>
                    {s.note && (
                      <small style={{ fontStyle: 'italic', marginTop: '3px', color: '#f3d2c3' }}>
                        “{s.note}”
                      </small>
                    )}
                    <div className="lib-song-links">
                      {s.spotify && (
                        <a href={s.spotify} target="_blank" rel="noopener noreferrer">
                          Open on Spotify ↗
                        </a>
                      )}
                      {s.youtube && (
                        <a href={s.youtube} target="_blank" rel="noopener noreferrer">
                          Open on YouTube ↗
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'admin' && (
          <div className="lib-panel">
            {!adminUnlocked ? (
              <>
                <h3>Admin Content Management</h3>
                <p className="sub">
                  Enter your passcode to add, edit, reorder, or remove photographs, songs, and
                  background music.
                </p>
                <form
                  style={{ display: 'flex', gap: '.5rem', maxWidth: '340px' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (adminPin.trim() === LIB_ADMIN_CODE) {
                      setAdminUnlocked(true);
                      setAdminErr('');
                    } else {
                      setAdminErr('Incorrect passcode.');
                    }
                  }}
                >
                  <input
                    className="lib-input"
                    type="password"
                    id="libAdminPin"
                    aria-label="Admin passcode"
                    placeholder="Passcode (default: 1603)"
                    value={adminPin}
                    onChange={(e) => setAdminPin(e.target.value)}
                  />
                  <button type="submit" className="lib-btn active" id="libAdminUnlock">
                    Unlock
                  </button>
                </form>
                {adminErr && (
                  <p id="libAdminErr" style={{ color: '#ff9bb8', fontSize: '.88rem', marginTop: '.5rem' }}>
                    {adminErr}
                  </p>
                )}
              </>
            ) : (
              <>
                <h3>Manage Our Little Library</h3>
                <p className="sub">All changes are saved automatically in your browser.</p>

                {manageToast && (
                  <p className="lib-status-note" role="status">
                    {manageToast}
                  </p>
                )}

                <div
                  style={{
                    display: 'flex',
                    gap: '.6rem',
                    flexWrap: 'wrap',
                    marginBottom: '1rem',
                  }}
                >
                  <label className="lib-btn active">
                    + Add Photos
                    <input
                      type="file"
                      id="libAddPhotos"
                      accept="image/*"
                      multiple
                      style={{ display: 'none' }}
                      onChange={(e) => handleAddPhotos(e.target.files)}
                    />
                  </label>
                  <label className="lib-btn">
                    ♪ Replace Background Music
                    <input
                      type="file"
                      id="libAddAudio"
                      accept="audio/*"
                      style={{ display: 'none' }}
                      onChange={(e) => handleReplaceAudio(e.target.files?.[0])}
                    />
                  </label>
                  <button
                    type="button"
                    className="lib-btn"
                    id="libAddSongBtn"
                    onClick={() => setShowAddSongForm((v) => !v)}
                  >
                    {showAddSongForm ? '✕ Cancel Song' : '+ Add Favourite Song'}
                  </button>
                </div>

                {showAddSongForm && (
                  <form className="lib-inline-form" onSubmit={handleAddSongSubmit}>
                    <div className="lib-inline-form-grid">
                      <input
                        className="lib-input"
                        placeholder="Song title *"
                        aria-label="Song title"
                        required
                        value={newSongTitle}
                        onChange={(e) => setNewSongTitle(e.target.value)}
                      />
                      <input
                        className="lib-input"
                        placeholder="Artist name"
                        aria-label="Artist name"
                        value={newSongArtist}
                        onChange={(e) => setNewSongArtist(e.target.value)}
                      />
                      <input
                        className="lib-input"
                        placeholder="Optional personal note"
                        aria-label="Optional personal note"
                        value={newSongNote}
                        onChange={(e) => setNewSongNote(e.target.value)}
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '.5rem' }}>
                      <button type="submit" className="lib-btn active">
                        Save Song
                      </button>
                    </div>
                  </form>
                )}

                <div id="libAdminList">
                  {libState.memories.map((mem, idx) => (
                    <div key={mem.id} className="lib-admin-row">
                      <img
                        src={mem.src}
                        alt={mem.title}
                        style={{
                          width: '60px',
                          height: '60px',
                          objectFit: 'contain',
                          background: 'rgba(0,0,0,.3)',
                          borderRadius: '6px',
                        }}
                      />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.35rem' }}>
                        <input
                          className="lib-input"
                          aria-label={`Title for ${mem.title}`}
                          value={mem.title}
                          placeholder="Title"
                          onChange={(e) => {
                            const val = e.target.value;
                            updateAndSave((prev) => ({
                              ...prev,
                              memories: prev.memories.map((item) =>
                                item.id === mem.id ? { ...item, title: val } : item
                              ),
                            }));
                          }}
                        />
                        <input
                          className="lib-input"
                          aria-label={`Date for ${mem.title}`}
                          value={mem.date}
                          placeholder="Date (optional)"
                          onChange={(e) => {
                            const val = e.target.value;
                            updateAndSave((prev) => ({
                              ...prev,
                              memories: prev.memories.map((item) =>
                                item.id === mem.id ? { ...item, date: val } : item
                              ),
                            }));
                          }}
                        />
                        <input
                          className="lib-input"
                          style={{ gridColumn: '1/-1' }}
                          aria-label={`Caption for ${mem.title}`}
                          value={mem.caption}
                          placeholder="Romantic caption (optional)"
                          onChange={(e) => {
                            const val = e.target.value;
                            updateAndSave((prev) => ({
                              ...prev,
                              memories: prev.memories.map((item) =>
                                item.id === mem.id ? { ...item, caption: val } : item
                              ),
                            }));
                          }}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '.25rem' }}>
                        <button
                          type="button"
                          className="lib-btn"
                          aria-label={`Move ${mem.title} up`}
                          disabled={idx === 0}
                          onClick={() => {
                            updateAndSave((prev) => {
                              const arr = prev.memories.slice();
                              [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                              return { ...prev, memories: arr };
                            });
                          }}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="lib-btn"
                          aria-label={`Move ${mem.title} down`}
                          disabled={idx === libState.memories.length - 1}
                          onClick={() => {
                            updateAndSave((prev) => {
                              const arr = prev.memories.slice();
                              [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                              return { ...prev, memories: arr };
                            });
                          }}
                        >
                          ↓
                        </button>
                        {pendingDeleteId === mem.id ? (
                          <div style={{ display: 'flex', gap: '.25rem' }}>
                            <button
                              type="button"
                              className="lib-btn"
                              style={{ color: '#ff9bb8', padding: '.2rem .45rem' }}
                              aria-label={`Confirm remove ${mem.title}`}
                              onClick={() => {
                                if (mem.customMediaId) {
                                  void deleteMediaDataUrl(mem.customMediaId);
                                }
                                updateAndSave((prev) => ({
                                  ...prev,
                                  memories: prev.memories.filter((item) => item.id !== mem.id),
                                }));
                                setPendingDeleteId(null);
                                setManageToast(`Removed "${mem.title}".`);
                              }}
                            >
                              Remove
                            </button>
                            <button
                              type="button"
                              className="lib-btn"
                              style={{ padding: '.2rem .45rem' }}
                              onClick={() => setPendingDeleteId(null)}
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="lib-btn"
                            aria-label={`Delete ${mem.title}`}
                            style={{ color: '#ff9bb8' }}
                            onClick={() => setPendingDeleteId(mem.id)}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {viewerMem && (
        <div className="lib-viewer" role="dialog" aria-modal="true" aria-label="Photo viewer">
          <div className="lib-viewer-top">
            <div style={{ color: '#fde8df' }}>
              <strong style={{ fontSize: '1.15rem' }}>{viewerMem.title}</strong>
              <span style={{ marginLeft: '.6rem', color: '#d8b7cb', fontSize: '.9rem' }}>
                {viewerIndex + 1} / {libState.memories.length}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="lib-btn"
                id="vFav"
                onClick={() => toggleFav(viewerMem.id)}
              >
                {viewerMem.fav ? '♥ Favourited' : '♡ Favourite'}
              </button>
              <button
                type="button"
                className="lib-btn"
                id="vZoomOut"
                onClick={() => setViewerZoom((z) => Math.max(0.5, +(z - 0.35).toFixed(2)))}
              >
                −
              </button>
              <button
                type="button"
                className="lib-btn"
                id="vZoomReset"
                onClick={() => setViewerZoom(1)}
              >
                {Math.round(viewerZoom * 100)}%
              </button>
              <button
                type="button"
                className="lib-btn"
                id="vZoomIn"
                onClick={() => setViewerZoom((z) => Math.min(3, +(z + 0.35).toFixed(2)))}
              >
                +
              </button>
              <button
                type="button"
                className="lib-btn active"
                id="vClose"
                onClick={() => setViewerIndex(-1)}
              >
                ✕ Close
              </button>
            </div>
          </div>

          <div className="lib-viewer-stage">
            <img
              src={viewerMem.src}
              alt={viewerMem.title}
              style={{ transform: `scale(${viewerZoom})` }}
            />
          </div>

          <div className="lib-viewer-bot">
            <button
              type="button"
              className="lib-btn"
              id="vPrev"
              disabled={viewerIndex === 0}
              onClick={() => {
                setViewerIndex((i) => Math.max(0, i - 1));
                setViewerZoom(1);
              }}
            >
              ◀ Previous
            </button>
            <span style={{ color: '#e9ccd9', fontStyle: 'italic', textAlign: 'center' }}>
              {viewerMem.caption || `${viewerMem.w} × ${viewerMem.h} • ${viewerMem.orient}`}
            </span>
            <button
              type="button"
              className="lib-btn"
              id="vNext"
              disabled={viewerIndex >= libState.memories.length - 1}
              onClick={() => {
                setViewerIndex((i) => Math.min(libState.memories.length - 1, i + 1));
                setViewerZoom(1);
              }}
            >
              Next ▶
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
