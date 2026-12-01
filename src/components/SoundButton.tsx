import { useEffect, useState } from 'react';
import { isMuted, onMutedChange, setMuted } from '../audio/sound';

/**
 * Sound on/off: an outlined circle in the bottom-right corner on every screen (the top right is the portal's X).
 * Above the game's bottom button bar on phones, which leaves room for it.
 */
export function SoundButton() {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [muted, setMutedState] = useState(isMuted);

  useEffect(() => onMutedChange(setMutedState), []);

  const color = pressed ? '#A586FF' : hovered ? '#D2AFFE' : 'white';

  return (
    <button
      type="button"
      className="sound-button fixed z-50 grid place-items-center rounded-full p-0"
      style={{ color, borderColor: color, transition: 'color 0.15s ease, border-color 0.15s ease' }}
      aria-label={muted ? 'Sound on' : 'Sound off'}
      aria-pressed={muted}
      title={muted ? 'Sound on' : 'Sound off'}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => {
        setHovered(false);
        setPressed(false);
      }}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onClick={() => setMuted(!muted)}
    >
      <svg className="sound-button-icon" viewBox="0 0 38 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M4 15H11L20 7V33L11 25H4V15Z" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {muted ? (
          <path d="M26 15L35 25M35 15L26 25" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M26 14.5C28.5 17.5 28.5 22.5 26 25.5M30.5 10C35.5 15.5 35.5 24.5 30.5 30" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
    </button>
  );
}
