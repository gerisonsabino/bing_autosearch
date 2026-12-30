import {
    DEFAULT_SETTINGS,
    RANDOM_INTERVAL,
    normalizeSettings,
    type Settings,
} from "./settings";

const STORAGE_KEY =
    "bing-autosearch:settings:v1";

const HELP_KEY =
    "bing-autosearch:help:v1";

const LEGACY_HELP_COOKIE = "_need_help";

function readCookie(name: string): string | null {
    try {
        for (const cookie of document.cookie.split(";")) {
            const trimmed = cookie.trim();

            if (trimmed.startsWith(`${name}=`)) {
                return decodeURIComponent(
                    trimmed.slice(name.length + 1),
                );
            }
        }
    } catch {
        // Cookies may be unavailable.
    }

    return null;
}

function migrateLegacySettings(): Settings | null {
    const limitRaw = readCookie("_search_limit");
    const intervalRaw = readCookie("_search_interval");
    const modeRaw = readCookie("_multitab_mode");

    if (
        limitRaw === null &&
        intervalRaw === null &&
        modeRaw === null
    ) {
        return null;
    }

    const limit =
        limitRaw === null ? undefined : Number(limitRaw);

    const interval =
        intervalRaw === null
            ? undefined
            : intervalRaw === "9999"
              ? RANDOM_INTERVAL
              : Number(intervalRaw);

    const mode =
        modeRaw === "true"
            ? "multitab"
            : modeRaw === "false"
              ? "iframe"
              : undefined;

    return normalizeSettings({
        limit,
        interval,
        mode,
    });
}

export function loadSettings(): Settings {
    try {
        const raw = localStorage.getItem(
            STORAGE_KEY,
        );

        if (raw === null) {
            const migrated = migrateLegacySettings();

            if (migrated === null) {
                return { ...DEFAULT_SETTINGS };
            }

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(migrated),
            );

            return migrated;
        }

        return normalizeSettings(
            JSON.parse(raw) as unknown,
        );
    } catch {
        return (
            migrateLegacySettings() ?? {
                ...DEFAULT_SETTINGS,
            }
        );
    }
}

export function saveSettings(
    settings: Settings,
): boolean {
    try {
        const normalized =
            normalizeSettings(settings);

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(normalized),
        );

        return true;
    } catch {
        return false;
    }
}

export function clearSettings(): boolean {
    try {
        localStorage.removeItem(STORAGE_KEY);

        return true;
    } catch {
        return false;
    }
}

export function shouldShowHelp(): boolean {
    try {
        const stored = localStorage.getItem(
            HELP_KEY,
        );

        if (stored !== null) {
            return stored !== "seen";
        }

        if (readCookie(LEGACY_HELP_COOKIE) !== null) {
            localStorage.setItem(HELP_KEY, "seen");

            return false;
        }

        return true;
    } catch {
        return readCookie(LEGACY_HELP_COOKIE) === null;
    }
}

export function markHelpAsSeen(): void {
    try {
        localStorage.setItem(
            HELP_KEY,
            "seen",
        );
    } catch {
        // Storage can be unavailable in private mode.
    }
}
