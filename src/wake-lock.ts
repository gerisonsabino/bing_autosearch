export class WakeLockManager {
    private sentinel:
        | WakeLockSentinel
        | null = null;

    private enabled = false;

    private requesting = false;

    async enable(): Promise<void> {
        this.enabled = true;

        await this.acquire();
    }

    async disable(): Promise<void> {
        this.enabled = false;

        const sentinel = this.sentinel;

        this.sentinel = null;

        if (sentinel) {
            try {
                await sentinel.release();
            } catch {
                // The lock may already be released.
            }
        }
    }

    async restore(): Promise<void> {
        if (
            this.enabled &&
            document.visibilityState === "visible"
        ) {
            await this.acquire();
        }
    }

    isActive(): boolean {
        return (
            this.sentinel !== null &&
            !this.sentinel.released
        );
    }

    private async acquire(): Promise<void> {
        if (
            !this.enabled ||
            this.requesting ||
            this.isActive() ||
            !("wakeLock" in navigator) ||
            document.visibilityState !== "visible"
        ) {
            return;
        }

        this.requesting = true;

        try {
            const sentinel =
                await navigator.wakeLock.request(
                    "screen",
                );

            if (!this.enabled) {
                await sentinel.release();

                return;
            }

            this.sentinel = sentinel;

            sentinel.addEventListener(
                "release",
                () => {
                    if (
                        this.sentinel === sentinel
                    ) {
                        this.sentinel = null;
                    }
                },
                { once: true },
            );
        } catch {
            this.sentinel = null;
        } finally {
            this.requesting = false;
        }
    }
}