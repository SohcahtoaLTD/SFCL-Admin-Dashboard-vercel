import { describe, expect, it, vi } from 'vitest';
import { collectPages, collectionLimitMessage, MAX_COLLECTION_PAGES } from './collect-pages';

function pagedSource(lastPage: number) {
  let inFlight = 0;
  let maxInFlight = 0;
  const requested: number[] = [];
  const fetchPage = vi.fn(async (page: number) => {
    requested.push(page);
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((resolve) => setTimeout(resolve, 1));
    inFlight--;
    return { items: [`row-${page}`], lastPage };
  });
  return { fetchPage, requested, maxInFlight: () => maxInFlight };
}

describe('collectPages', () => {
  it('returns one page without further requests', async () => {
    const source = pagedSource(1);
    await expect(collectPages(source.fetchPage)).resolves.toEqual({
      items: ['row-1'],
      truncated: false,
    });
    expect(source.fetchPage).toHaveBeenCalledTimes(1);
  });

  it('keeps page order and never has more than `concurrency` requests in flight', async () => {
    const source = pagedSource(10);
    const result = await collectPages(source.fetchPage, { concurrency: 3 });
    expect(result.items).toEqual(Array.from({ length: 10 }, (_, i) => `row-${i + 1}`));
    expect(result.truncated).toBe(false);
    expect(source.maxInFlight()).toBeLessThanOrEqual(3);
  });

  it('stops at the page cap and reports the load as truncated', async () => {
    const source = pagedSource(MAX_COLLECTION_PAGES + 30);
    const result = await collectPages(source.fetchPage);
    expect(source.fetchPage).toHaveBeenCalledTimes(MAX_COLLECTION_PAGES);
    expect(result.items).toHaveLength(MAX_COLLECTION_PAGES);
    expect(result.truncated).toBe(true);
  });

  it('fails the load and stops requesting more pages when one page fails', async () => {
    const fetchPage = vi.fn(async (page: number) => {
      if (page === 2) throw new Error('page 2 failed');
      await new Promise((resolve) => setTimeout(resolve, 1));
      return { items: [page], lastPage: 20 };
    });
    await expect(collectPages(fetchPage, { concurrency: 2 })).rejects.toThrow('page 2 failed');
    expect(fetchPage.mock.calls.length).toBeLessThan(20);
  });

  it('stops when the signal is aborted', async () => {
    const controller = new AbortController();
    const fetchPage = vi.fn(async (page: number) => {
      if (page === 2) controller.abort();
      return { items: [page], lastPage: 20 };
    });
    await expect(
      collectPages(fetchPage, { concurrency: 1, signal: controller.signal }),
    ).rejects.toBeDefined();
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });
});

describe('collectionLimitMessage', () => {
  it('names the row limit and the rows', () => {
    expect(collectionLimitMessage('customers')).toBe(
      'Search and filters cover the first 2,000 customers only. Narrow the filters to see the rest.',
    );
  });
});
