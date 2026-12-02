/** Rows per request when a table loads every page for client-side search and filters. */
export const COLLECTION_PAGE_SIZE = 100;

/**
 * Most pages one table load may request. Each page is one API call, and the API allows
 * each staff member about 100 calls a minute per service, so a load must stay well
 * under that to leave room for refreshes and the rest of the page.
 */
export const MAX_COLLECTION_PAGES = 20;

/** Most rows a table can search before it says the results are partial. */
export const MAX_COLLECTION_ROWS = COLLECTION_PAGE_SIZE * MAX_COLLECTION_PAGES;

/** Pages requested at the same time, so a load never arrives at the API as one burst. */
export const COLLECTION_CONCURRENCY = 4;

export interface CollectedPage<T> {
  items: T[];
  lastPage: number;
}

export interface CollectedRows<T> {
  items: T[];
  /** True when more pages exist than were loaded, so search only covers the first rows. */
  truncated: boolean;
}

export interface CollectPagesOptions {
  maxPages?: number;
  concurrency?: number;
  signal?: AbortSignal;
}

/**
 * Loads page 1, then the remaining pages (up to `maxPages`) with at most `concurrency`
 * requests in flight, keeping rows in page order. Any failed page fails the whole load.
 */
export async function collectPages<T>(
  fetchPage: (page: number) => Promise<CollectedPage<T>>,
  {
    maxPages = MAX_COLLECTION_PAGES,
    concurrency = COLLECTION_CONCURRENCY,
    signal,
  }: CollectPagesOptions = {},
): Promise<CollectedRows<T>> {
  const first = await fetchPage(1);
  const reportedLastPage = Math.max(1, Math.floor(first.lastPage) || 1);
  const lastPage = Math.min(reportedLastPage, Math.max(1, maxPages));
  const pages: T[][] = [first.items];

  let next = 2;
  let failed = false;
  const worker = async () => {
    // Once any page fails the load is over: stop the other workers asking for more.
    while (!failed && next <= lastPage) {
      if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
      const page = next++;
      try {
        pages[page - 1] = (await fetchPage(page)).items;
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  const workers = Math.min(Math.max(1, concurrency), lastPage - 1);
  await Promise.all(Array.from({ length: workers }, worker));

  return { items: pages.flat(), truncated: reportedLastPage > lastPage };
}

/** What a table says when it could only load the first `MAX_COLLECTION_ROWS` rows. */
export function collectionLimitMessage(noun: string): string {
  return `Search and filters cover the first ${MAX_COLLECTION_ROWS.toLocaleString('en-US')} ${noun} only. Narrow the filters to see the rest.`;
}
