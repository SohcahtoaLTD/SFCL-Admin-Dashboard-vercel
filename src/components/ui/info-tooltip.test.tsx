// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { InfoTooltip } from './info-tooltip';

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

describe('InfoTooltip', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders an accessible trigger button and reveals guidance on focus', async () => {
    render(
      <InfoTooltip
        label="More information about Employment letter"
        description="Proof that you work where you say you do."
        source="Your HR department."
      />,
    );

    const trigger = screen.getByRole('button', {
      name: 'More information about Employment letter',
    });
    expect(trigger).toBeTruthy();

    fireEvent.focus(trigger);

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip.textContent).toContain('Proof that you work where you say you do.');
    expect(tooltip.textContent).toContain('Get it from:');
    expect(tooltip.textContent).toContain('Your HR department.');
  });

  it('omits the source line when not provided', async () => {
    render(
      <InfoTooltip label="More information about Document" description="Upload a clear copy." />,
    );

    const trigger = screen.getByRole('button', {
      name: 'More information about Document',
    });
    fireEvent.focus(trigger);

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip.textContent).toContain('Upload a clear copy.');
    expect(tooltip.textContent).not.toContain('Get it from:');
  });
});
