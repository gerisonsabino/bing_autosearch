import {
    getInterval,
    type Settings,
} from "./settings";

import { TERM_GROUPS } from "./terms";

export interface SearchItem {
    index: number;
    term: string;
    url: string;
    delay: number;
}

export type SearchResult =
    | "opened"
    | "blocked"
    | "embedded";

const FORM_PARAMS = [
    "QBLH",
    "QBRE",
    "HDRSC1",
    "LGWQS1",
    "LGWQS2",
    "LGWQS3",
    "R5FD",
    "R5FD1",
    "R5FD2",
    "R5FD3",
    "R5FD4",
    "R5FD5",
    "R5FD6",
    "R5FD7",
    "QSRE1",
    "QSRE2",
    "QSRE3",
    "QSRE4",
    "QSRE5",
    "QSRE6",
    "QSRE7",
    "QSRE8",
] as const;

function randomItem<T>(
    items: readonly T[],
): T {
    const item = items[
        Math.floor(Math.random() * items.length)
    ];

    if (item === undefined) {
        throw new Error("Empty collection");
    }

    return item;
}

function shuffle<T>(
    items: readonly T[],
): T[] {
    const result = [...items];

    for (
        let index = result.length - 1;
        index > 0;
        index--
    ) {
        const randomIndex = Math.floor(
            Math.random() * (index + 1),
        );

        const current = result[index];
        const random = result[randomIndex];

        if (
            current === undefined ||
            random === undefined
        ) {
            continue;
        }

        result[index] = random;
        result[randomIndex] = current;
    }

    return result;
}

function getUniqueTerms(): string[] {
    const terms = new Map<string, string>();

    for (const group of TERM_GROUPS) {
        for (const rawTerm of group) {
            const term = rawTerm.trim();

            if (!term) {
                continue;
            }

            const key = term.toLocaleLowerCase();

            if (!terms.has(key)) {
                terms.set(key, term);
            }
        }
    }

    return [...terms.values()];
}

function createSearchUrl(
    term: string,
): string {
    const url = new URL(
        "https://www.bing.com/search",
    );

    url.searchParams.set(
        "q",
        term.toLowerCase(),
    );

    url.searchParams.set(
        "FORM",
        randomItem(FORM_PARAMS),
    );

    return url.toString();
}

export function generateSearches(
    settings: Settings,
): SearchItem[] {
    const terms = shuffle(getUniqueTerms());

    if (terms.length < settings.limit) {
        throw new Error(
            "Not enough unique search terms",
        );
    }

    let elapsed = 0;

    return terms
        .slice(0, settings.limit)
        .map((term, position) => {
            if (position > 0) {
                elapsed += getInterval(
                    settings.interval,
                );
            }

            return {
                index: position + 1,
                term,
                url: createSearchUrl(term),
                delay: elapsed,
            };
        });
}

export function getSearchDuration(
    searches: readonly SearchItem[],
): number {
    return searches.at(-1)?.delay ?? 0;
}

export function openSearchWindow(
    search: SearchItem,
    lifetime = 10_000,
): Window | null {
    try {
        const popup = window.open(
            search.url,
            `bing-search-${search.index}`,
        );

        if (!popup) {
            return null;
        }

        window.setTimeout(() => {
            try {
                popup.close();
            } catch {
                // Cross-origin access may be restricted.
            }
        }, Math.max(1_000, lifetime));

        return popup;
    } catch {
        return null;
    }
}

export function openSearchFrame(
    container: HTMLElement,
    search: SearchItem,
): HTMLIFrameElement {
    const frame =
        document.createElement("iframe");

    frame.src = search.url;
    frame.title = search.term;
    frame.dataset.index = String(search.index);
    frame.referrerPolicy = "strict-origin-when-cross-origin";

    container.replaceChildren(frame);

    return frame;
}

export function clearSearchFrame(
    container: HTMLElement,
): void {
    container.replaceChildren();
}