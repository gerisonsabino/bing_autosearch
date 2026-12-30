import {
    DEFAULT_SETTINGS,
    formatInterval,
    formatSettings,
    formatTime,
    isSearchLimit,
    isSearchMode,
    parseInterval,
    type Settings,
} from "./settings";

import {
    loadSettings,
    markHelpAsSeen,
    saveSettings,
    shouldShowHelp,
} from "./storage";

import { Timer } from "./timer";

import {
    clearSearchFrame,
    generateSearches,
    getSearchDuration,
    openSearchFrame,
    openSearchWindow,
    type SearchItem,
} from "./search";

import { WakeLockManager } from "./wake-lock";

const APP_TITLE =
    "Bing Auto Search for Microsoft Rewards";

const REWARDS_URL =
    "https://rewards.bing.com/pointsbreakdown";

function requiredElement<
    T extends HTMLElement,
>(
    id: string,
    constructor: {
        new (): T;
    },
): T {
    const element = document.getElementById(id);

    if (!(element instanceof constructor)) {
        throw new Error(
            `Missing or invalid element: #${id}`,
        );
    }

    return element;
}

class App {
    private readonly elements = {
        start: requiredElement(
            "btn-start",
            HTMLButtonElement,
        ),

        stop: requiredElement(
            "btn-stop",
            HTMLButtonElement,
        ),

        help: requiredElement(
            "btn-help",
            HTMLButtonElement,
        ),

        dialog: requiredElement(
            "modal-help",
            HTMLDialogElement,
        ),

        limit: requiredElement(
            "slc-limit",
            HTMLSelectElement,
        ),

        interval: requiredElement(
            "slc-interval",
            HTMLSelectElement,
        ),

        mode: requiredElement(
            "slc-multitab",
            HTMLSelectElement,
        ),

        progress: requiredElement(
            "span-progress",
            HTMLSpanElement,
        ),

        settings: requiredElement(
            "div-settings",
            HTMLSpanElement,
        ),

        timer: requiredElement(
            "div-timer",
            HTMLSpanElement,
        ),

        bing: requiredElement(
            "div-bing",
            HTMLDivElement,
        ),

        status: requiredElement(
            "status",
            HTMLParagraphElement,
        ),

        rewards: requiredElement(
            "lnk-rewards",
            HTMLAnchorElement,
        ),
    };

    private readonly timer = new Timer();

    private readonly wakeLock =
        new WakeLockManager();

    private settings: Settings = loadSettings();

    private searches: SearchItem[] = [];

    private running = false;

    private completed = 0;

    private runStartedAt = 0;

    private currentIndex = 0;

    private popup: Window | null = null;

    private readonly controller =
        new AbortController();

    init(): void {
        this.syncSettings();
        this.bindEvents();
        this.render();

        if (shouldShowHelp()) {
            this.showHelp();
        }
    }

    destroy(): void {
        this.stop(false);
        this.controller.abort();
    }

    private bindEvents(): void {
        const { signal } = this.controller;

        this.elements.start.addEventListener(
            "click",
            () => this.start(),
            { signal },
        );

        this.elements.stop.addEventListener(
            "click",
            () => this.stop(),
            { signal },
        );

        this.elements.help.addEventListener(
            "click",
            () => this.showHelp(),
            { signal },
        );

        this.elements.dialog.addEventListener(
            "close",
            () => markHelpAsSeen(),
            { signal },
        );

        this.elements.dialog.addEventListener(
            "click",
            (event) => {
                if (
                    event.target ===
                    this.elements.dialog
                ) {
                    this.elements.dialog.close();
                }
            },
            { signal },
        );

        this.elements.limit.addEventListener(
            "change",
            () => this.updateSettings(),
            { signal },
        );

        this.elements.interval.addEventListener(
            "change",
            () => this.updateSettings(),
            { signal },
        );

        this.elements.mode.addEventListener(
            "change",
            () => this.updateSettings(),
            { signal },
        );

        document.addEventListener(
            "visibilitychange",
            () => {
                void this.wakeLock.restore();
            },
            { signal },
        );
    }

    private showHelp(): void {
        if (!this.elements.dialog.open) {
            this.elements.dialog.showModal();
        }
    }

    private syncSettings(): void {
        this.elements.limit.value =
            String(this.settings.limit);

        this.elements.interval.value =
            String(this.settings.interval);

        this.elements.mode.value =
            this.settings.mode;
    }

    private updateSettings(): void {
        if (this.running) {
            return;
        }

        const limit = Number(
            this.elements.limit.value,
        );

        const mode = this.elements.mode.value;

        this.settings = {
            limit: isSearchLimit(limit)
                ? limit
                : DEFAULT_SETTINGS.limit,

            interval: parseInterval(
                this.elements.interval.value,
            ),

            mode: isSearchMode(mode)
                ? mode
                : DEFAULT_SETTINGS.mode,
        };

        const persisted = saveSettings(
            this.settings,
        );

        this.syncSettings();
        this.render();

        if (!persisted) {
            this.setStatus(
                "Settings apply to this session only.",
            );
        }
    }

    private start(): void {
        if (this.running) {
            return;
        }

        try {
            this.searches = generateSearches(
                this.settings,
            );
        } catch (error) {
            this.setStatus(
                error instanceof Error
                    ? error.message
                    : "Unable to generate searches.",
            );

            return;
        }

        this.running = true;
        this.completed = 0;
        this.currentIndex = 0;
        this.runStartedAt = Date.now();

        this.elements.rewards.hidden = true;

        this.render();

        void this.wakeLock.enable();

        this.runNext();
    }

    private runNext(): void {
        if (!this.running) {
            return;
        }

        const search =
            this.searches[this.currentIndex];

        if (!search) {
            this.finish();

            return;
        }

        const elapsed =
            Date.now() - this.runStartedAt;

        const remaining = Math.max(
            0,
            search.delay - elapsed,
        );

        if (remaining > 0) {
            this.timer.start(
                remaining,
                (time) => {
                    this.renderTimer(time);
                },
                () => this.runNext(),
            );

            return;
        }

        if (!this.executeSearch(search)) {
            this.stop(false);

            this.setStatus(
                "Popup blocked. Allow popups and start again.",
            );

            return;
        }

        this.completed = search.index;
        this.currentIndex++;

        this.renderProgress();

        if (
            this.currentIndex >=
            this.searches.length
        ) {
            this.finish();

            return;
        }

        this.runNext();
    }

    private executeSearch(
        search: SearchItem,
    ): boolean {
        if (this.settings.mode === "iframe") {
            openSearchFrame(
                this.elements.bing,
                search,
            );

            return true;
        }

        const next =
            this.searches[this.currentIndex + 1];

        const lifetime = next
            ? Math.min(
                10_000,
                Math.max(
                    1_000,
                    next.delay - search.delay - 500,
                ),
            )
            : 10_000;

        this.popup = openSearchWindow(
            search,
            lifetime,
        );

        return this.popup !== null;
    }

    private stop(
        showRewards = true,
    ): void {
        this.timer.stop();
        this.running = false;

        void this.wakeLock.disable();

        clearSearchFrame(this.elements.bing);

        this.render();

        this.setStatus("Auto search stopped.");

        this.elements.rewards.hidden =
            !showRewards;
    }

    private finish(): void {
        this.timer.stop();
        this.running = false;

        void this.wakeLock.disable();

        this.render();

        this.setStatus(
            "Search requests finished. Check Microsoft Rewards manually.",
        );

        this.elements.rewards.hidden = false;
    }

    private render(): void {
        this.elements.start.hidden = this.running;
        this.elements.stop.hidden = !this.running;

        this.elements.limit.disabled = this.running;
        this.elements.interval.disabled = this.running;
        this.elements.mode.disabled = this.running;

        this.elements.settings.textContent =
            `Auto Search Settings: ${formatSettings(this.settings)}.`;

        this.renderProgress();

        if (!this.running) {
            this.elements.timer.textContent = "";
        }
    }

    private renderProgress(): void {
        const current = String(
            this.completed,
        ).padStart(2, "0");

        const total = String(
            this.settings.limit,
        ).padStart(2, "0");

        const progress = `(${current}/${total})`;

        this.elements.progress.textContent =
            progress;

        document.title = this.running
            ? `${progress} - Bing Auto Search Running`
            : APP_TITLE;
    }

    private renderTimer(
        next: number,
    ): void {
        const total = getSearchDuration(
            this.searches,
        );

        const elapsed =
            Date.now() - this.runStartedAt;

        const remaining = Math.max(
            0,
            total - elapsed,
        );

        const interval = formatInterval(
            this.settings.interval,
        );

        this.elements.timer.textContent =
            `Next search in ${formatTime(next)}. ` +
            `Estimated completion: ${formatTime(remaining, true)}. ` +
            `Interval: ${interval}.`;
    }

    private setStatus(
        message: string,
    ): void {
        this.elements.status.textContent =
            message;
    }
}

const app = new App();

app.init();