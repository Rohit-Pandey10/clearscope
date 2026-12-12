// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { ParticleWaveBackground } from './ParticleWaveBackground.jsx';

afterEach(() => {
  cleanup();
});

describe('ParticleWaveBackground', () => {
  it('renders an aria-hidden, pointer-events-none canvas backdrop and cleans up on unmount', () => {
    const mockCtx = {
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      fillStyle: '',
    };
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(mockCtx);
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');

    const { unmount } = render(<ParticleWaveBackground />);

    const container = screen.getByTestId('particle-wave-background');
    expect(container.getAttribute('aria-hidden')).toBe('true');
    expect(container.className).toContain('pointer-events-none');
    expect(container.querySelector('canvas')).toBeTruthy();
    expect(mockCtx.clearRect).toHaveBeenCalled();
    expect(mockCtx.fill).toHaveBeenCalled();

    unmount();
    expect(cancelSpy).toHaveBeenCalled();

    getContextSpy.mockRestore();
    cancelSpy.mockRestore();
  });
});

