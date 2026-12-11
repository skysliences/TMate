'use client';

import { useEffect, useState } from 'react';

function isEditing(element: Element | null) {
  if (element instanceof HTMLTextAreaElement) {
    return !element.readOnly && element.inputMode !== 'none';
  }
  if (element instanceof HTMLInputElement) {
    return (
      !element.readOnly &&
      element.inputMode !== 'none' &&
      /^(text|search|url|tel|email|password|number)$/.test(element.type)
    );
  }
  return element instanceof HTMLElement && element.isContentEditable;
}

export function useKeyboardViewport() {
  const [keyboardHeight, setKeyboardHeight] = useState<number>();

  useEffect(() => {
    const viewport = window.visualViewport;
    let width = window.innerWidth;
    let restingHeight = viewport?.height ?? window.innerHeight;
    let frame: number | undefined;

    function sync() {
      const height = viewport?.height ?? window.innerHeight;
      const editing = isEditing(document.activeElement);
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        restingHeight = height;
      } else if (!editing || height > restingHeight) {
        restingHeight = height;
      }

      // A focused field alone does not imply an on-screen keyboard.
      const availableHeight = Math.max(restingHeight, window.innerHeight);
      const visible = editing && (viewport?.scale ?? 1) === 1 && availableHeight - height > 100;
      setKeyboardHeight(visible ? Math.round(height) : undefined);
    }

    function scheduleSync() {
      if (frame !== undefined) return;
      frame = window.requestAnimationFrame(() => {
        frame = undefined;
        sync();
      });
    }

    window.addEventListener('resize', scheduleSync);
    viewport?.addEventListener('resize', scheduleSync);
    document.addEventListener('focusin', scheduleSync);
    document.addEventListener('focusout', scheduleSync);
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', scheduleSync);
      viewport?.removeEventListener('resize', scheduleSync);
      document.removeEventListener('focusin', scheduleSync);
      document.removeEventListener('focusout', scheduleSync);
    };
  }, []);

  return keyboardHeight;
}
