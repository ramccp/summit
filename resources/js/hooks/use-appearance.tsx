import { useSyncExternalStore } from 'react';

/** The sky. Night is also the dark theme; the other three are light. */
export type Scene = 'dawn' | 'day' | 'dusk' | 'night';
export type Appearance = Scene | 'auto';

const SCENES: Appearance[] = ['auto', 'dawn', 'day', 'dusk', 'night'];
const listeners = new Set<() => void>();
let appearance: Appearance = 'auto';
let scene: Scene = 'day';

// Keep these hours the same as the inline script in app.blade.php.
export function sceneAt(hour: number): Scene {
    if (hour >= 5 && hour < 8) {
        return 'dawn';
    }

    if (hour >= 8 && hour < 17) {
        return 'day';
    }

    return hour >= 17 && hour < 19 ? 'dusk' : 'night';
}

function apply(): void {
    scene = appearance === 'auto' ? sceneAt(new Date().getHours()) : appearance;

    const root = document.documentElement;
    root.dataset.scene = scene;
    root.classList.toggle('dark', scene === 'night');
    root.style.colorScheme = scene === 'night' ? 'dark' : 'light';
    listeners.forEach((listener) => listener());
}

export function initializeTheme(): void {
    if (typeof window === 'undefined') {
        return;
    }

    const saved = document.cookie.match(/(?:^|; )appearance=(\w+)/)?.[1];
    appearance = SCENES.find((item) => item === saved) ?? 'auto';
    apply();
    // The sky moves on by itself while the page stays open.
    window.setInterval(apply, 60_000);
}

export function updateAppearance(next: Appearance): void {
    appearance = next;
    document.cookie = `appearance=${next};path=/;max-age=31536000;SameSite=Lax`;
    apply();
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
};

export function useAppearance() {
    const current = useSyncExternalStore(
        subscribe,
        () => appearance,
        (): Appearance => 'auto',
    );
    const shown = useSyncExternalStore(
        subscribe,
        () => scene,
        (): Scene => 'day',
    );

    return {
        appearance: current,
        scene: shown,
        resolvedAppearance: shown === 'night' ? 'dark' : 'light',
        updateAppearance,
    } as const;
}
