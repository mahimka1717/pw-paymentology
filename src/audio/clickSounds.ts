import { playEffect } from './sound';

/**
 * Click plays on every click or tap on something interactive. An element can say otherwise with data-sound:
 * "transition" adds the Stinger (buttons that change screen), "undo" plays Undo instead of Click, "none" stays quiet.
 */
export function installClickSounds() {
  document.addEventListener('click', event => {
    const target = event.target as Element | null;
    const control = target?.closest?.('[data-sound], button, [role="button"], a[href]');
    if (!control) return;
    const sound = control.getAttribute('data-sound');
    if (sound === 'none') return;
    if (sound === 'undo') {
      playEffect('undo');
      return;
    }
    playEffect('click');
    if (sound === 'transition') playEffect('stinger');
  }, true);
}
