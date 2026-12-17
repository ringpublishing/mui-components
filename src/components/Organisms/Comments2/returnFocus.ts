/**
 * Gives the focus back to `target`, without scrolling to it, unless the user has moved it out of `container` meanwhile.
 * A control that was disabled or removed leaves the focus on the page, which counts as not moved.
 */
export function returnFocus(target: HTMLElement | null | undefined, container: HTMLElement | null): void {
    const active = document.activeElement;

    if (active === null || active === document.body || container?.contains(active)) {
        target?.focus({ preventScroll: true });
    }
}
