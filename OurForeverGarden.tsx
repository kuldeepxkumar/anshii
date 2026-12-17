import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar as CalendarIcon,
  ChevronRight,
  Music,
  PenLine,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  FOREVER_GARDEN_IMAGE,
  FOREVER_TEMPLE_IMAGE,
  FOREVER_TREE_SLOTS,
} from '../../data/forever';
import type {
  DiaryEntrySaveInput,
  ForeverGardenData,
  ForeverView,
  WishItem,
} from '../../types/forever';
import {
  getMarkedEntryDates,
  getRecentWishes,
  getTodayIsoDate,
  removeDiaryEntryById,
  removeWishById,
  upsertDiaryEntry,
} from '../../utils/foreverHelpers';
import {
  addForeverWish,
  completeForeverWish,
  deleteForeverEntry,
  loadForeverGarden,
  loadForeverName,
  saveForeverEntry,
  saveForeverName,
  uploadForeverPhoto,
} from '../../utils/mediaStorage';
import { DiaryBookModal } from './DiaryBookModal';
import { GardenCalendar } from './GardenCalendar';
import { GardenInteractiveFx } from './GardenInteractiveFx';
import { GardenSoundEngine } from './GardenSoundEngine';
import { AuthorNameModal, ReadWishModal, WriteWishModal } from './WishModals';

interface OurForeverGardenProps {
  onClose: () => void;
}

interface StatusBanner {
  message: string;
  kind: 'success' | 'error';
}

const CONTROL_PILL_CLASS =
  'flex h-9 items-center gap-1.5 rounded-full border border-gold bg-card px-3 text-[13px] font-semibold text-card-foreground shadow-sm transition-transform focus-visible:outline-2 focus-visible:outline-ring';

export function OurForeverGarden({ onClose }: OurForeverGardenProps) {
  const [gardenData, setGardenData] = useState<ForeverGardenData>({
    wishes: [],
    entries: [],
  });
  const [loadError, setLoadError] = useState(false);
  const [authorName, setAuthorName] = useState('');
  const [namePrompt, setNamePrompt] = useState<{ then: (() => void) | null } | null>(null);
  const [view, setView] = useState<ForeverView>('garden');
  const [wishModalOpen, setWishModalOpen] = useState(false);
  const [savingWish, setSavingWish] = useState(false);
  const [completingWish, setCompletingWish] = useState(false);
  const [activeWish, setActiveWish] = useState<WishItem | null>(null);
  const [diaryDate, setDiaryDate] = useState<string | null>(null);
  const [selectedCalDate, setSelectedCalDate] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [banner, setBanner] = useState<StatusBanner | null>(null);

  const soundRef = useRef<GardenSoundEngine | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string, kind: 'success' | 'error') => {
    setBanner({ message, kind });
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setBanner(null);
      bannerTimerRef.current = null;
    }, 3400);
  }, []);

  const fetchGarden = useCallback(async () => {
    setLoadError(false);
    try {
      const loaded = await loadForeverGarden();
      setGardenData(loaded);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    setAuthorName(loadForeverName());
    void fetchGarden();

    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, [fetchGarden]);

  useEffect(() => {
    soundRef.current?.setTemple(view === 'temple');
  }, [view]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (namePrompt) {
        setNamePrompt(null);
      } else if (activeWish) {
        setActiveWish(null);
      } else if (wishModalOpen) {
        setWishModalOpen(false);
      } else if (diaryDate) {
        setDiaryDate(null);
      } else if (view === 'temple') {
        setView('garden');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [namePrompt, activeWish, wishModalOpen, diaryDate, view]);

  const requireAuthorName = useCallback(
    (action: () => void) => {
      if (authorName) {
        action();
      } else {
        setNamePrompt({ then: action });
      }
    },
    [authorName]
  );

  const handleOpenWishComposer = useCallback(() => {
    requireAuthorName(() => setWishModalOpen(true));
  }, [requireAuthorName]);

  const handleOpenDate = useCallback((isoDate: string) => {
    setSelectedCalDate(isoDate);
    setCalendarOpen(false);
    setDiaryDate(isoDate);
  }, []);

  const handleOpenDiary = useCallback(() => {
    handleOpenDate(selectedCalDate ?? getTodayIsoDate());
  }, [handleOpenDate, selectedCalDate]);

  const handleToggleSound = () => {
    const next = !soundOn;
    if (!soundRef.current) {
      soundRef.current = new GardenSoundEngine();
    }
    if (next) {
      soundRef.current.start();
      soundRef.current.setTemple(view === 'temple');
    } else {
      soundRef.current.stop();
    }
    setSoundOn(next);
  };

  const handleAddWish = async (body: string) => {
    setSavingWish(true);
    try {
      const created = await addForeverWish(authorName, body);
      setGardenData((prev) => ({ ...prev, wishes: [...prev.wishes, created] }));
      setWishModalOpen(false);
      notify('Your sealed letter is hanging on the tree', 'success');
    } catch {
      notify('The wish could not be saved. Please try again.', 'error');
    } finally {
      setSavingWish(false);
    }
  };

  const handleCompleteWish = async (wish: WishItem) => {
    setCompletingWish(true);
    try {
      await completeForeverWish(wish.id);
      setGardenData((prev) => ({
        ...prev,
        wishes: removeWishById(prev.wishes, wish.id),
      }));
      setActiveWish(null);
      notify('Wish completed and removed from the tree ♡', 'success');
    } catch {
      notify('The wish could not be completed. Please try again.', 'error');
    } finally {
      setCompletingWish(false);
    }
  };

  const handleSaveEntry = useCallback(async (input: DiaryEntrySaveInput) => {
    const saved = await saveForeverEntry(input);
    setGardenData((prev) => ({
      ...prev,
      entries: upsertDiaryEntry(prev.entries, saved),
    }));
  }, []);

  const handleDeleteEntry = useCallback(
    async (entryId: string) => {
      await deleteForeverEntry(entryId);
      setGardenData((prev) => ({
        ...prev,
        entries: removeDiaryEntryById(prev.entries, entryId),
      }));
      notify('Note deleted', 'success');
    },
    [notify]
  );

  const hangingWishes = useMemo(
    () => getRecentWishes(gardenData.wishes, FOREVER_TREE_SLOTS),
    [gardenData.wishes]
  );
  const markedDates = useMemo(
    () => getMarkedEntryDates(gardenData.entries),
    [gardenData.entries]
  );

  const sceneSrc = view === 'garden' ? FOREVER_GARDEN_IMAGE : FOREVER_TEMPLE_IMAGE;
  const anySubModalOpen =
    wishModalOpen ||
    activeWish !== null ||
    diaryDate !== null ||
    namePrompt !== null;

  return (
    <main className="forever-root relative h-dvh w-full overflow-hidden bg-background">
      <h1 className="sr-only">Our Forever</h1>

      <div className="absolute inset-0">
        <div
          className={`natural-scene ${view === 'garden' ? 'pink-garden' : 'quiet-temple'}`}
        >
          <img
            className="natural-photo"
            src={sceneSrc}
            alt={
              view === 'garden'
                ? 'Pink blossom tree, glowing lanterns, sunset lake and a crimson diary'
                : 'Cherry blossom branches in daylight'
            }
          />
          <GardenInteractiveFx
            view={view}
            imageSrc={FOREVER_GARDEN_IMAGE}
            onTreeClick={handleOpenWishComposer}
            onDiaryClick={handleOpenDiary}
          />
          <div className="natural-shade" />

          <header className="natural-heading">
            <p>{view === 'garden' ? 'A PLACE FOR THE TWO OF US' : 'OUR QUIET CORNER'}</p>
            <h2>{view === 'garden' ? 'Our Forever' : 'Temple'}</h2>
          </header>

          {view === 'garden' && (
            <div className="natural-wishes">
              {hangingWishes.map((wish) => (
                <button
                  key={wish.id}
                  type="button"
                  className="natural-wish"
                  onClick={() => setActiveWish(wish)}
                  aria-label={`Open sealed letter from ${wish.authorName}`}
                >
                  <span className="env-knot" aria-hidden="true" />
                  <span className="env-flap" aria-hidden="true" />
                  <span className="env-pocket" aria-hidden="true" />
                  <span className="env-seal" aria-hidden="true">
                    ♡
                  </span>
                  <span className="env-sender">From {wish.authorName}</span>
                </button>
              ))}
            </div>
          )}

          {view === 'garden' && (
            <div className="natural-diary" onClick={handleOpenDiary}>
              <span>OUR DAILY</span>
              <strong>Chapters</strong>
              <span>♡</span>
            </div>
          )}
        </div>
      </div>

      {/* Floating scene action capsules */}
      <div className={view === 'garden' && !anySubModalOpen ? '' : 'hidden'}>
        <button
          type="button"
          className="garden-label garden-label-gold absolute left-0 top-0 z-10"
          onClick={handleOpenWishComposer}
        >
          <PenLine className="size-3.5" aria-hidden="true" />
          Write a Wish
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="garden-label garden-action-temple absolute left-0 top-0 z-10"
          onClick={() => setView('temple')}
        >
          Go to Temple
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="garden-label garden-action-diary absolute left-0 top-0 z-10"
          onClick={handleOpenDiary}
        >
          <BookOpen className="size-3.5" aria-hidden="true" />
          Open Diary
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      {loadError && (
        <div className="absolute left-1/2 top-3 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full bg-card px-4 py-1.5 text-sm text-card-foreground shadow-lg">
          <span>Saved memories could not be loaded.</span>
          <button
            type="button"
            className="font-bold underline"
            onClick={() => void fetchGarden()}
          >
            Try again
          </button>
        </div>
      )}

      {banner && (
        <div
          role="status"
          className="pointer-events-none absolute left-1/2 top-14 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full border border-gold bg-card px-4 py-1 text-center text-sm font-semibold text-card-foreground shadow-lg sm:top-4"
        >
          {banner.message}
        </div>
      )}

      {view === 'garden' && (
        <div className="scene-calendar absolute right-3 top-3 z-20 flex flex-col items-end gap-2">
          {calendarOpen ? (
            <GardenCalendar
              selected={selectedCalDate}
              marked={markedDates}
              onSelect={handleOpenDate}
              onClose={() => setCalendarOpen(false)}
            />
          ) : (
            <button
              type="button"
              className={CONTROL_PILL_CLASS}
              onClick={() => setCalendarOpen(true)}
            >
              <CalendarIcon className="size-3.5" />
              Calendar
            </button>
          )}
        </div>
      )}

      <div className="scene-sound absolute bottom-3 left-3 z-20 flex max-w-[calc(100vw-1.5rem)] flex-wrap items-center justify-end gap-1.5">
        {authorName && view === 'garden' && (
          <button
            type="button"
            className={`${CONTROL_PILL_CLASS} max-w-[10rem] min-w-0`}
            onClick={() => setNamePrompt({ then: null })}
            title="Change your name"
          >
            <span className="truncate">{authorName} ♡</span>
          </button>
        )}

        <button
          type="button"
          className={CONTROL_PILL_CLASS}
          onClick={handleToggleSound}
          aria-pressed={soundOn}
          aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
        >
          <Music className="size-3.5" />
          <span>{soundOn ? 'ON' : 'OFF'}</span>
          {soundOn ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
        </button>

        <button
          type="button"
          className={CONTROL_PILL_CLASS}
          onClick={onClose}
          aria-label="Back to doors"
        >
          <ArrowLeft className="size-3.5" />
          <span>Doors</span>
        </button>
      </div>

      {view === 'temple' && (
        <button
          type="button"
          className="garden-label absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5"
          onClick={() => setView('garden')}
        >
          <ArrowLeft className="size-3.5" /> Back to Garden
        </button>
      )}

      <WriteWishModal
        open={wishModalOpen}
        name={authorName}
        wishes={gardenData.wishes}
        saving={savingWish}
        onSubmit={(body) => void handleAddWish(body)}
        onView={(wish) => setActiveWish(wish)}
        onChangeName={() => setNamePrompt({ then: null })}
        onClose={() => setWishModalOpen(false)}
      />

      <ReadWishModal
        wish={activeWish}
        completing={completingWish}
        onComplete={(wish) => void handleCompleteWish(wish)}
        onClose={() => setActiveWish(null)}
      />

      {diaryDate && (
        <DiaryBookModal
          date={diaryDate}
          entries={gardenData.entries}
          name={authorName}
          onDate={(isoDate) => {
            setDiaryDate(isoDate);
            setSelectedCalDate(isoDate);
          }}
          onClose={() => setDiaryDate(null)}
          onAuthorChange={(nextName) => {
            saveForeverName(nextName);
            setAuthorName(nextName);
          }}
          onSave={handleSaveEntry}
          onDelete={handleDeleteEntry}
          onUpload={uploadForeverPhoto}
          onNotify={notify}
        />
      )}

      <AuthorNameModal
        open={namePrompt !== null}
        current={authorName}
        onClose={() => setNamePrompt(null)}
        onSave={(nextName) => {
          saveForeverName(nextName);
          setAuthorName(nextName);
          const pending = namePrompt?.then;
          setNamePrompt(null);
          pending?.();
        }}
      />
    </main>
  );
}
