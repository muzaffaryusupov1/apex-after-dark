export function createInputManager({
  onPause,
  onFocusLost,
  onResume,
  onRestart,
  onCameraToggle,
  leftButton,
  rightButton,
  throttleButton,
  brakeButton,
  boostButton,
  handbrakeButton
}) {
  const keys = Object.create(null);
  const touch = {
    left: false,
    right: false,
    throttle: false,
    brake: false,
    boost: false,
    handbrake: false
  };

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

    if (key === 'escape' && !event.repeat) onPause?.();
    if (key === 'r' && !event.repeat) onRestart?.();
    if (event.code === 'KeyC' && !event.repeat) onCameraToggle?.();
  }

  function handleKeyUp(event) {
    keys[getGameKey(event)] = false;
  }

  function clearControls() {
    for (const key of Object.keys(keys)) keys[key] = false;
    for (const key of Object.keys(touch)) touch[key] = false;
  }

  function handleWindowBlur() {
    clearControls();
    onFocusLost?.();
  }

  function handleVisibilityChange() {
    if (document.hidden) handleWindowBlur();
  }

  function bindTouchButton(button, control) {
    if (!button) return;

    const press = (event) => {
      event.preventDefault();
      touch[control] = true;
      button.classList.add('is-pressed');
      button.setPointerCapture?.(event.pointerId);
    };

    const release = (event) => {
      event?.preventDefault?.();
      touch[control] = false;
      button.classList.remove('is-pressed');
    };

    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', (event) => event.preventDefault());

    return () => {
      button.removeEventListener('pointerdown', press);
      button.removeEventListener('pointerup', release);
      button.removeEventListener('pointercancel', release);
      button.removeEventListener('lostpointercapture', release);
    };
  }

  const unbindTouch = [
    bindTouchButton(leftButton, 'left'),
    bindTouchButton(rightButton, 'right'),
    bindTouchButton(throttleButton, 'throttle'),
    bindTouchButton(brakeButton, 'brake'),
    bindTouchButton(boostButton, 'boost'),
    bindTouchButton(handbrakeButton, 'handbrake')
  ].filter(Boolean);

  addEventListener('keydown', handleKeyDown);
  addEventListener('keyup', handleKeyUp);
  addEventListener('blur', handleWindowBlur);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  return {
    keys,
    getThrottle: () => Boolean(keys.w || keys.arrowup || touch.throttle),
    getBrake: () => Boolean(keys.s || keys.arrowdown || touch.brake),
    getHandbrake: () => Boolean(keys[' '] || touch.handbrake),
    getBoosting: (boostAmount, speed) => Boolean(
      boostAmount > 0 &&
      speed >= 0 &&
      (keys.shift || touch.boost) &&
      (keys.w || keys.arrowup || touch.throttle)
    ),
    getSteerInput: () =>
      ((keys.a || keys.arrowleft || touch.left) ? -1 : 0) +
      ((keys.d || keys.arrowright || touch.right) ? 1 : 0),
    destroy() {
      removeEventListener('keydown', handleKeyDown);
      removeEventListener('keyup', handleKeyUp);
      removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      unbindTouch.forEach((unbind) => unbind());
      clearControls();
    }
  };
}
