import { useCallback, useEffect, useRef, useState } from 'react';
import { DoorsSection } from './components/doors/DoorsSection';
import { OurForeverGarden } from './components/forever/OurForeverGarden';
import { HeroSection } from './components/hero/HeroSection';
import { CloudFlightOverlay } from './components/intro/CloudFlightOverlay';
import { OurLittleLibrary } from './components/library/OurLittleLibrary';
import { MomentsWorld } from './components/moments/MomentsWorld';
import { OurStoryModal } from './components/story/OurStoryModal';
import type { DoorInfo } from './types/universe';
import {
  buildForeverHref,
  buildUniverseReturnHref,
  type HistoryNavState,
  isForeverPathname,
  shouldStartAtDoors,
} from './utils/foreverRoute';

const UNIVERSE_TITLE = 'Our Little Universe ♡';
const FOREVER_TITLE = 'Our Forever — Garden Petals';

function isAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

function getInitialForeverRoute(): boolean {
  if (typeof window === 'undefined') return false;
  return isForeverPathname(window.location.pathname);
}

function getInitialDoorsTarget(): boolean {
  if (typeof window === 'undefined') return false;
  return shouldStartAtDoors(window.location.pathname, window.location.hash, window.history.state);
}

export default function App() {
  const [isForeverPage, setIsForeverPage] = useState<boolean>(() => getInitialForeverRoute());
  const [introMounted, setIntroMounted] = useState<boolean>(
    () => !isAutostart() && !getInitialForeverRoute() && !getInitialDoorsTarget()
  );
  const [introVisible, setIntroVisible] = useState<boolean>(
    () => !isAutostart() && !getInitialForeverRoute() && !getInitialDoorsTarget()
  );
  const [revealed, setRevealed] = useState<boolean>(
    () => isAutostart() || getInitialDoorsTarget()
  );
  const [travelMounted, setTravelMounted] = useState(false);
  const [activeDoor, setActiveDoor] = useState<DoorInfo | null>(null);
  const pendingScrollToDoorsRef = useRef<boolean>(getInitialDoorsTarget());

  useEffect(() => {
    document.title = isForeverPage ? FOREVER_TITLE : UNIVERSE_TITLE;
  }, [isForeverPage]);

  useEffect(() => {
    const shouldLock =
      !isForeverPage && (introVisible || travelMounted || activeDoor !== null);
    document.body.classList.toggle('locked', shouldLock);
    return () => {
      document.body.classList.remove('locked');
    };
  }, [isForeverPage, introVisible, travelMounted, activeDoor]);

  useEffect(() => {
    if (!isForeverPage && pendingScrollToDoorsRef.current) {
      pendingScrollToDoorsRef.current = false;
      requestAnimationFrame(() => {
        document.getElementById('doors')?.scrollIntoView({ behavior: 'instant' });
      });
    }
  }, [isForeverPage]);

  useEffect(() => {
    const handlePopState = () => {
      const nextForever = isForeverPathname(window.location.pathname);
      setIsForeverPage(nextForever);
      setActiveDoor(null);
      setTravelMounted(false);

      if (nextForever) {
        window.scrollTo(0, 0);
      } else {
        setIntroMounted(false);
        setIntroVisible(false);
        setRevealed(true);
        if (shouldStartAtDoors(window.location.pathname, window.location.hash, window.history.state)) {
          pendingScrollToDoorsRef.current = true;
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleIntroReady = useCallback(() => {
    setIntroVisible(false);
    setRevealed(true);
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntroMounted(false);
  }, []);

  const handleExplore = useCallback(() => {
    if (travelMounted) return;
    setTravelMounted(true);
  }, [travelMounted]);

  const handleTravelReady = useCallback(() => {
    const doorsEl = document.getElementById('doors');
    if (doorsEl) {
      doorsEl.scrollIntoView({ behavior: 'instant' });
    }
  }, []);

  const handleTravelComplete = useCallback(() => {
    setTravelMounted(false);
  }, []);

  const handleOpenDoor = useCallback((door: DoorInfo) => {
    if (door.id === 'forever') {
      const currentUrl = window.location.pathname + window.location.search;
      const originState: HistoryNavState = {
        page: 'universe',
        scrollToDoors: true,
      };
      window.history.replaceState(originState, '', currentUrl);

      const foreverState: HistoryNavState = {
        page: 'our-forever',
        fromDoors: true,
        returnUrl: currentUrl,
      };
      window.history.pushState(foreverState, '', buildForeverHref(window.location.search));
      setActiveDoor(null);
      setIsForeverPage(true);
      window.scrollTo(0, 0);
      return;
    }

    setActiveDoor(door);
  }, []);

  const handleCloseDoor = useCallback(() => {
    setActiveDoor(null);
  }, []);

  const handleBackToDoors = useCallback(() => {
    const state = (window.history.state ?? {}) as HistoryNavState;
    if (state.fromDoors) {
      window.history.back();
      return;
    }

    const returnHref = buildUniverseReturnHref(state.returnUrl, window.location.search);
    window.history.pushState(
      { page: 'universe', scrollToDoors: true } satisfies HistoryNavState,
      '',
      returnHref
    );
    pendingScrollToDoorsRef.current = true;
    setIntroMounted(false);
    setIntroVisible(false);
    setRevealed(true);
    setIsForeverPage(false);
  }, []);

  if (isForeverPage) {
    return <OurForeverGarden onClose={handleBackToDoors} />;
  }

  return (
    <>
      {introMounted && (
        <CloudFlightOverlay
          mode="intro"
          onReady={handleIntroReady}
          onComplete={handleIntroComplete}
        />
      )}

      {travelMounted && (
        <CloudFlightOverlay
          mode="travel"
          onReady={handleTravelReady}
          onComplete={handleTravelComplete}
        />
      )}

      <main>
        <HeroSection
          introVisible={introVisible}
          revealed={revealed}
          onExplore={handleExplore}
        />
        <DoorsSection onOpenDoor={handleOpenDoor} />
      </main>

      {activeDoor?.id === 'story' && <OurStoryModal onClose={handleCloseDoor} />}
      {activeDoor?.id === 'dreams' && <OurLittleLibrary onClose={handleCloseDoor} />}
      {activeDoor?.id === 'moments' && <MomentsWorld onClose={handleCloseDoor} />}
    </>
  );
}
