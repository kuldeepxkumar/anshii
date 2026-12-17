import { useEffect, useState } from 'react';
import { DOOR_IMAGES, DOORS, SCENE_IMAGES } from '../../data/universeConfig';
import type { DoorInfo } from '../../types/universe';

interface DoorsSectionProps {
  onOpenDoor: (door: DoorInfo) => void;
}

export function DoorsSection({ onOpenDoor }: DoorsSectionProps) {
  const [openingDoor, setOpeningDoor] = useState<DoorInfo | null>(null);

  useEffect(() => {
    if (!openingDoor) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const door = openingDoor;
    const timer = window.setTimeout(
      () => {
        setOpeningDoor(null);
        onOpenDoor(door);
      },
      reducedMotion ? 100 : 3200
    );
    return () => window.clearTimeout(timer);
  }, [openingDoor, onOpenDoor]);

  return (
    <section className="doors" id="doors">
      <img className="bg" src={SCENE_IMAGES.doorsBg} alt="" />
      <div className="veil" />
      <div className="fx" id="flies2" aria-hidden="true">
        {Array.from({ length: 30 }, (_, i) => (
          <span
            key={i}
            style={{
              position: 'absolute',
              left: `${(i * 29) % 100}%`,
              top: `${(i * 47) % 100}%`,
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: 'var(--gold)',
              boxShadow: '0 0 10px var(--gold)',
              animation: `drift ${4 + (i % 4)}s ease-in-out infinite, twinkle ${
                2 + (i % 3)
              }s ease-in-out infinite`,
            }}
          />
        ))}
      </div>
      <div className="inner">
        <h2>Welcome to Our Little Universe ♡</h2>
        <p className="lead">Four Doors. Four Worlds. Countless Memories. One Little Universe of Us.</p>
      </div>
      <div className="grid" id="grid">
        {DOORS.map((door, i) => (
          <button
            key={door.id}
            type="button"
            className="door"
            style={{ '--c': door.color } as React.CSSProperties}
            onClick={() => {
              if (!openingDoor) setOpeningDoor(door);
            }}
          >
            <div className="frame">
              <div className="ring" style={{ animationDelay: `${i * -2}s` }} />
              <img
                className="pic"
                src={DOOR_IMAGES[door.id]}
                alt={`${door.name} door`}
                style={{ animation: `float-y ${5 + i}s ease-in-out infinite` }}
              />
              <span className="spark" style={{ left: '15%', bottom: '20%', animationDuration: '3s' }}>
                ✦
              </span>
              <span
                className="spark"
                style={{
                  left: '47%',
                  bottom: '20%',
                  animationDuration: '4s',
                  animationDelay: '.8s',
                }}
              >
                ♥
              </span>
              <span
                className="spark"
                style={{
                  left: '79%',
                  bottom: '20%',
                  animationDuration: '5s',
                  animationDelay: '1.6s',
                }}
              >
                ✦
              </span>
              <span className="fly" style={{ animationDuration: `${6 + i}s` }}>
                🦋
              </span>
            </div>
            <div className="label">
              <b>
                {door.symbol} {door.name}
              </b>
              <span>{door.desc}</span>
            </div>
          </button>
        ))}
      </div>
      <p className="always">You &amp; Me… Always ♡</p>

      {openingDoor && (
        <div
          className="modal"
          style={{ '--c': openingDoor.color } as React.CSSProperties}
          aria-hidden="true"
        >
          <div className="opening">
            <div className="halo" />
            <div className="portal-ring" />
            <div className="portal-ring second" />
            <img className="pic" src={DOOR_IMAGES[openingDoor.id]} alt="" />
            {Array.from({ length: 24 }, (_, i) => {
              const angle = (i / 24) * Math.PI * 2;
              return (
                <span
                  key={i}
                  className="portal-spark"
                  style={
                    {
                      '--x': `${Math.cos(angle) * 38}vmin`,
                      '--y': `${Math.sin(angle) * 38}vmin`,
                      '--delay': `${0.3 + (i % 6) * 0.09}s`,
                    } as React.CSSProperties
                  }
                >
                  {i % 3 ? '✦' : '♥'}
                </span>
              );
            })}
          </div>
          <div className="flash" />
        </div>
      )}
    </section>
  );
}
