import { Component, Suspense } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lazyWithRetry } from '../lazyWithRetry.js';

class TestErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return <div role="alert">{this.state.error.message}</div>;
    }
    return this.props.children;
  }
}

describe('lazyWithRetry', () => {
  const originalLocation = window.location;
  let reloadMock;
  let consoleErrorSpy;

  beforeEach(() => {
    window.sessionStorage.clear();
    reloadMock = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, reload: reloadMock },
    });
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
    consoleErrorSpy.mockRestore();
  });

  it('renders a valid lazy module cleanly', async () => {
    const LazyHello = lazyWithRetry(
      async () => ({ default: () => <span>Loaded ok</span> }),
      'HelloPage',
    );

    render(
      <Suspense fallback={<span>Loading…</span>}>
        <LazyHello />
      </Suspense>,
    );

    expect(await screen.findByText('Loaded ok')).toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('triggers reload and stays suspended instead of passing undefined to React.lazy', async () => {
    const LazyUndefined = lazyWithRetry(async () => undefined, 'UndefinedPage');

    render(
      <TestErrorBoundary>
        <Suspense fallback={<span>Loading fallback</span>}>
          <LazyUndefined />
        </Suspense>
      </TestErrorBoundary>,
    );

    await waitFor(() => {
      expect(reloadMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText('Loading fallback')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('surfaces a clean error to the boundary when reload cooldown is active', async () => {
    window.sessionStorage.setItem(
      'schoolSmisChunkReload:CooldownPage',
      String(Date.now()),
    );

    const LazyMissingDefault = lazyWithRetry(
      async () => ({ default: undefined }),
      'CooldownPage',
    );

    render(
      <TestErrorBoundary>
        <Suspense fallback={<span>Loading fallback</span>}>
          <LazyMissingDefault />
        </Suspense>
      </TestErrorBoundary>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load dynamically imported module: CooldownPage',
    );
    expect(reloadMock).not.toHaveBeenCalled();
  });
});
