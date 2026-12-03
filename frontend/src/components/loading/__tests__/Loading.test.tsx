import { render, screen } from '@testing-library/react';
import { Loading } from '../Loading';

// styled-components injects its CSS into document.head, and jsdom resolves it
// in getComputedStyle, so the interpolated sizes can be asserted directly.
const renderLoading = (props: Parameters<typeof Loading>[0] = {}) => {
  render(<Loading {...props} />);
  const status = screen.getByRole('status');
  return { status, dots: Array.from(status.children) };
};

describe('Loading', () => {
  it('is announced as "Wird geladen" by default', () => {
    const { status } = renderLoading();
    expect(screen.getByRole('status', { name: 'Wird geladen' })).toBe(status);
  });

  it('uses a custom accessible label', () => {
    renderLoading({ label: 'Angebote werden geladen' });
    expect(screen.getByRole('status', { name: 'Angebote werden geladen' })).toBeInTheDocument();
  });

  it('renders three pulsing dots with staggered delays', () => {
    const { dots } = renderLoading();
    expect(dots).toHaveLength(3);
    dots.forEach((dot) => expect(dot).toHaveStyle({ borderRadius: '50%' }));
    expect(dots.map((dot) => getComputedStyle(dot).animationDelay)).toEqual(['0s', '0.2s', '0.4s']);
  });

  test.each([
    // [size, expected dot size, expected gap (size * 0.6)]
    [undefined, '10px', '6px'],
    [20, '20px', '12px'],
  ])('size %p -> dots %s, gap %s', (size, dotSize, gap) => {
    const { status, dots } = renderLoading(size === undefined ? {} : { size });
    expect(status).toHaveStyle({ gap });
    dots.forEach((dot) => expect(dot).toHaveStyle({ width: dotSize, height: dotSize }));
  });
});
