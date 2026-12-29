export function createInputManager({ onPause, onFocusLost, onResume, onRestart, onCameraToggle, leftButton, rightButton }) {
  const keys = Object.create(null);
  let steerTouch = 0;

  function getGameKey(event) {
    if (event.code && event.code.startsWith('Key')) return event.code.slice(3).toLowerCase();
    return event.key.toLowerCase();
  }

  function handleKeyDown(event) {
    const key = getGameKey(event);
    keys[key] = true;

    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }

    if (key === 'escape' && !event.repeat) {
      onPause?.();
    }
    if (key === 'r' && !event.repeat) {
      onRestart?.();
    }
    if (event.code === 'KeyC' && !event.repeat) {
      onCameraToggle?.();
    }
  }

  function handleKeyUp(event) {
    keys[getGameKey(event)] = false;
  }

  function clearControls() {
    for (const key of Object.keys(keys)) keys[key] = false;
    steerTouch = 0;
  }

  function handleWindowBlur() {
    clearControls();
    onFocusLost?.();
  }

  function handleVisibilityChange() {
    if (document.hidden) handleWindowBlur();
  }

  function bindTouchButton(button, direction) {
    if (!button) return;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      steerTouch = direction;
      button.setPointerCapture?.(event.pointerId);
    });
    const release = () => {
      if (steerTouch === direction) steerTouch = 0;
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  }

  addEventListener('keydown', handleKeyDown);
  addEventListener('keyup', handleKeyUp);
  addEventListener('blur', handleWindowBlur);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  bindTouchButton(leftButton, -1);
  bindTouchButton(rightButton, 1);

  return {
    keys,
    getThrottle: () => Boolean(keys.w || keys.arrowup),
    getBrake: () => Boolean(keys.s || keys.arrowdown),
    getHandbrake: () => Boolean(keys[' ']),
    getBoosting: (boost, speed) => Boolean(keys.shift && boost > 0 && (keys.w || keys.arrowup) && speed >= 0),
    getSteerInput: () => (((keys.a || keys.arrowleft) ? -1 : 0) + ((keys.d || keys.arrowright) ? 1 : 0)) || steerTouch,
    destroy() {
      removeEventListener('keydown', handleKeyDown);
      removeEventListener('keyup', handleKeyUp);
      removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearControls();
    }
  };
}
