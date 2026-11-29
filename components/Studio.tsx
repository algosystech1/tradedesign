'use client';
import { useEffect } from 'react';

export function Studio() {
  useEffect(() => {
    // Module evaluation is cached by the browser. Keep the entrypoint singleton in React strict mode.
    const active = document.querySelector('script[data-tradedesign-studio]');
    if (active) return;
    const runtime = document.createElement('script');
    runtime.type = 'module';
    runtime.src = '/app.js';
    runtime.dataset.tradedesignStudio = 'true';
    document.body.append(runtime);
  }, []);
  return null;
}
