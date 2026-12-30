export type TimerTick = (
    remaining: number,
) => void;

export type TimerComplete = () => void;

export class Timer {
    private timeoutId:
        | ReturnType<typeof setTimeout>
        | null = null;

    private intervalId:
        | ReturnType<typeof setInterval>
        | null = null;

    private deadline = 0;

    private running = false;

    private generation = 0;

    start(
        duration: number,
        onTick: TimerTick,
        onComplete: TimerComplete,
    ): void {
        this.stop();

        if (
            !Number.isFinite(duration) ||
            duration < 0
        ) {
            throw new RangeError(
                "Invalid timer duration",
            );
        }

        const generation = this.generation;

        this.running = true;
        this.deadline = Date.now() + duration;

        onTick(this.getRemaining());

        if (duration === 0) {
            this.stop();
            onComplete();

            return;
        }

        this.intervalId = setInterval(() => {
            if (
                !this.running ||
                generation !== this.generation
            ) {
                return;
            }

            onTick(this.getRemaining());
        }, 250);

        this.timeoutId = setTimeout(() => {
            if (
                !this.running ||
                generation !== this.generation
            ) {
                return;
            }

            this.stop();
            onComplete();
        }, duration);
    }

    stop(): void {
        this.generation++;

        if (this.timeoutId !== null) {
            clearTimeout(this.timeoutId);
            this.timeoutId = null;
        }

        if (this.intervalId !== null) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }

        this.deadline = 0;
        this.running = false;
    }

    isRunning(): boolean {
        return this.running;
    }

    getRemaining(): number {
        if (!this.running) {
            return 0;
        }

        return Math.max(
            0,
            this.deadline - Date.now(),
        );
    }
}