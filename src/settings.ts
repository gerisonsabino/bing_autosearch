export const SEARCH_LIMITS = [
    5,
    10,
    20,
    25,
    30,
    35,
    40,
    45,
    50,
] as const;

export const RANDOM_INTERVAL = "random" as const;

export const SEARCH_INTERVALS = [
    5_000,
    10_000,
    15_000,
    30_000,
    60_000,
    120_000,
    180_000,
    240_000,
    300_000,
] as const;

export type SearchLimit =
    (typeof SEARCH_LIMITS)[number];

export type FixedInterval =
    (typeof SEARCH_INTERVALS)[number];

export type SearchInterval =
    | FixedInterval
    | typeof RANDOM_INTERVAL;

export type SearchMode =
    | "iframe"
    | "multitab";

export interface Settings {
    limit: SearchLimit;
    interval: SearchInterval;
    mode: SearchMode;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
    limit: 35,
    interval: 10_000,
    mode: "iframe",
};

export function isSearchLimit(
    value: unknown,
): value is SearchLimit {
    return (
        typeof value === "number" &&
        SEARCH_LIMITS.some(
            (limit) => limit === value,
        )
    );
}

export function isSearchInterval(
    value: unknown,
): value is SearchInterval {
    return (
        value === RANDOM_INTERVAL ||
        (
            typeof value === "number" &&
            SEARCH_INTERVALS.some(
                (interval) => interval === value,
            )
        )
    );
}

export function isSearchMode(
    value: unknown,
): value is SearchMode {
    return (
        value === "iframe" ||
        value === "multitab"
    );
}

export function normalizeSettings(
    value: unknown,
): Settings {
    if (
        typeof value !== "object" ||
        value === null
    ) {
        return { ...DEFAULT_SETTINGS };
    }

    const input = value as Partial<
        Record<keyof Settings, unknown>
    >;

    return {
        limit: isSearchLimit(input.limit)
            ? input.limit
            : DEFAULT_SETTINGS.limit,

        interval: isSearchInterval(input.interval)
            ? input.interval
            : DEFAULT_SETTINGS.interval,

        mode: isSearchMode(input.mode)
            ? input.mode
            : DEFAULT_SETTINGS.mode,
    };
}

export function parseInterval(
    value: string,
): SearchInterval {
    if (value === RANDOM_INTERVAL) {
        return RANDOM_INTERVAL;
    }

    const number = Number(value);

    return isSearchInterval(number)
        ? number
        : DEFAULT_SETTINGS.interval;
}

export function getInterval(
    interval: SearchInterval,
): number {
    if (interval !== RANDOM_INTERVAL) {
        return interval;
    }

    const min = 10;
    const max = 60;

    return (
        Math.floor(
            Math.random() * (max - min + 1),
        ) + min
    ) * 1_000;
}

export function formatInterval(
    interval: SearchInterval,
): string {
    if (interval === RANDOM_INTERVAL) {
        return "10–60 seconds (random)";
    }

    if (interval < 60_000) {
        return `${interval / 1_000} seconds`;
    }

    const minutes = interval / 60_000;

    return minutes === 1
        ? "1 minute"
        : `${minutes} minutes`;
}

export function formatMode(
    mode: SearchMode,
): string {
    return mode === "multitab"
        ? "Enabled"
        : "Disabled";
}

export function formatTime(
    milliseconds: number,
    showHours = false,
): string {
    const totalSeconds = Math.max(
        0,
        Math.ceil(milliseconds / 1_000),
    );

    const hours = Math.floor(
        totalSeconds / 3_600,
    );

    const minutes = showHours
        ? Math.floor(totalSeconds / 60) % 60
        : Math.floor(totalSeconds / 60);

    const seconds = totalSeconds % 60;

    const mm = String(minutes).padStart(2, "0");
    const ss = String(seconds).padStart(2, "0");

    if (!showHours) {
        return `${mm}:${ss}`;
    }

    const hh = String(hours).padStart(2, "0");

    return `${hh}:${mm}:${ss}`;
}

export function formatSettings(
    settings: Settings,
): string {
    return [
        `${settings.limit} searches`,
        `${formatInterval(settings.interval)} interval`,
        `Multi-tab Mode ${formatMode(settings.mode)}`,
    ].join(", ");
}