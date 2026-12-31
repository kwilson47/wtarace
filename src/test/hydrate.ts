import { act, type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

/** Renders `element` as the build would (a clean URL, no stored preferences), then hydrates it in a browser-like state. */
export async function hydrationErrors(element: ReactElement, browser: () => void = () => {}): Promise<unknown[]> {
  window.history.replaceState(null, '', '/');
  window.localStorage.clear();
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  document.body.appendChild(container);
  browser();
  const errors: unknown[] = [];
  await act(async () => {
    hydrateRoot(container, element, { onRecoverableError: (error) => errors.push(error) });
  });
  container.remove();
  return errors;
}
