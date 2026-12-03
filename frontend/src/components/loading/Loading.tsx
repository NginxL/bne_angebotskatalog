import styled, { keyframes } from 'styled-components';

const pulse = keyframes`
  0%, 100% {
    transform: scale(0.5);
    opacity: 0.4;
  }
  50% {
    transform: scale(1);
    opacity: 1;
  }
`;

const Dots = styled.span<{ $size: number }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ $size }) => $size * 0.6}px;
`;

const Dot = styled.span<{ $size: number; $delay: number }>`
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;
  border-radius: 50%;
  background: currentColor;
  animation: ${pulse} 1.2s ease-in-out infinite;
  animation-delay: ${({ $delay }) => $delay}s;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.7;
  }
`;

interface LoadingProps {
  /** Diameter of a single circle in px. The whole animation scales with it. */
  size?: number;
  /** Accessible label announced to screen readers. */
  label?: string;
}

export const Loading = ({ size = 10, label = 'Wird geladen' }: LoadingProps) => (
  <Dots $size={size} role="status" aria-label={label}>
    <Dot $size={size} $delay={0} />
    <Dot $size={size} $delay={0.2} />
    <Dot $size={size} $delay={0.4} />
  </Dots>
);
