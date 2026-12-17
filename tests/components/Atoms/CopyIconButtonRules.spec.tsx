import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { act, fireEvent } from '@testing-library/react';
import { Box } from '@mui/material';
import { render } from '../../test-utils/customRenderer.js';
import { CopyIconButton } from '../../../src/components/Atoms/CopyIconButton/CopyIconButton.js';

const VALUE = 'https://rss.example.com/feed.xml';

const click = async (button: HTMLElement): Promise<void> => {
    await act(async () => {
        fireEvent.click(button);
        await Promise.resolve();
        await Promise.resolve();
    });
};

const wait = (ms: number): void => {
    act(() => {
        vi.advanceTimersByTime(ms);
    });
};

/** The tooltip leaves through a transition, so its timers are run in a few rounds. */
const settle = (): void => {
    for (let round = 0; round < 5; round++) {
        wait(500);
    }
};

/** The id of the timer that ends a confirmation lasting `ms`. */
const confirmationTimer = (setTimeoutSpy: MockInstance<typeof setTimeout>, ms: number): unknown => {
    const at = setTimeoutSpy.mock.calls.findIndex((call) => call[1] === ms);

    return setTimeoutSpy.mock.results[at]?.value;
};

describe('CopyIconButton rules', () => {
    const writeText = vi.fn<(text: string) => Promise<void>>();

    beforeEach(() => {
        vi.useFakeTimers();
        writeText.mockReset().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    });

    it('shows the copy label in a tooltip only while the pointer is over the button', () => {
        const { getByTestId, queryByRole } = render(<CopyIconButton value={VALUE} labels={{ copy: 'Kopiuj' }} />);
        const button = getByTestId('ring-copyiconbutton');

        expect(queryByRole('tooltip')).toBeNull();

        fireEvent.mouseOver(button);
        wait(500);

        expect(queryByRole('tooltip')?.textContent).toBe('Kopiuj');

        fireEvent.mouseLeave(button);
        settle();

        expect(queryByRole('tooltip')).toBeNull();
    });

    it('shows the copied label in a tooltip without the pointer, for as long as the confirmation lasts', async () => {
        const { getByTestId, queryByRole } = render(
            <CopyIconButton value={VALUE} labels={{ copied: 'Skopiowano' }} copiedForMs={400} />,
        );

        await click(getByTestId('ring-copyiconbutton'));

        expect(queryByRole('tooltip')?.textContent).toBe('Skopiowano');

        settle();

        expect(queryByRole('tooltip')).toBeNull();
    });

    it('has no tooltip and copies nothing when disabled', async () => {
        const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const { getByTestId, queryByRole } = render(<CopyIconButton value={VALUE} disabled={true} />);
        const button = getByTestId('ring-copyiconbutton') as HTMLButtonElement;

        expect(button.disabled).toBe(true);

        fireEvent.mouseOver(button);
        wait(500);
        await click(button);

        expect(queryByRole('tooltip')).toBeNull();
        expect(writeText).not.toHaveBeenCalled();
        // MUI reports a disabled button inside a Tooltip.
        expect(report).not.toHaveBeenCalled();
    });

    it('takes the action colour, and the success colour while the confirmation shows', async () => {
        const { getByTestId } = render(
            <>
                <CopyIconButton value={VALUE} />
                <Box data-testid="action" sx={{ color: 'action.active' }} />
                <Box data-testid="success" sx={{ color: 'success.main' }} />
            </>,
        );
        const button = getByTestId('ring-copyiconbutton');
        const colourOf = (id: string): string => getComputedStyle(getByTestId(id)).color;
        const idle = getComputedStyle(button).color;

        expect(colourOf('success')).not.toBe(colourOf('action'));
        expect(idle).toBe(colourOf('action'));

        await click(button);

        expect(getComputedStyle(button).color).toBe(colourOf('success'));

        wait(1500);

        expect(getComputedStyle(button).color).toBe(idle);
    });

    it('drops a confirmation that is showing when the next copy fails', async () => {
        const onCopyError = vi.fn();
        const setTimeoutSpy = vi.spyOn(window, 'setTimeout');
        const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
        const { getByTestId } = render(<CopyIconButton value={VALUE} copiedForMs={1234} onCopyError={onCopyError} />);
        const button = getByTestId('ring-copyiconbutton');

        await click(button);

        expect(button.getAttribute('data-copied')).toBe('true');

        writeText.mockRejectedValue(new Error('denied'));
        document.execCommand = vi.fn().mockReturnValue(false);
        await click(button);

        expect(onCopyError).toHaveBeenCalledTimes(1);
        expect(button.getAttribute('data-copied')).toBe('false');
        expect(clearTimeoutSpy).toHaveBeenCalledWith(confirmationTimer(setTimeoutSpy, 1234));
    });

    it('leaves no timer behind when it unmounts during the confirmation', async () => {
        const setTimeoutSpy = vi.spyOn(window, 'setTimeout');
        const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
        const { getByTestId, unmount } = render(<CopyIconButton value={VALUE} copiedForMs={1234} />);

        await click(getByTestId('ring-copyiconbutton'));

        const timer = confirmationTimer(setTimeoutSpy, 1234);

        expect(timer).toBeDefined();
        expect(clearTimeoutSpy).not.toHaveBeenCalledWith(timer);

        unmount();

        expect(clearTimeoutSpy).toHaveBeenCalledWith(timer);
    });

    it('hides the fallback textarea from assistive technology and from sight, read-only', async () => {
        Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });

        let seen: Record<string, string | null> | undefined;

        document.execCommand = vi.fn(() => {
            const textarea = document.querySelector('textarea') as HTMLTextAreaElement;

            seen = {
                hidden: textarea.getAttribute('aria-hidden'),
                readonly: textarea.getAttribute('readonly'),
                position: textarea.style.position,
                opacity: textarea.style.opacity,
            };

            return true;
        });

        const { getByTestId } = render(<CopyIconButton value={VALUE} />);

        await click(getByTestId('ring-copyiconbutton'));

        expect(seen).toEqual({ hidden: 'true', readonly: '', position: 'fixed', opacity: '0' });
    });

    it('names the confirmation separately when ariaLabels.copied is given', async () => {
        const { getByTestId, container, queryByRole } = render(
            <CopyIconButton
                value={VALUE}
                labels={{ copied: 'Skopiowano' }}
                ariaLabels={{ copied: 'Adres skopiowany' }}
            />,
        );
        const button = getByTestId('ring-copyiconbutton');

        await click(button);

        expect(button.getAttribute('aria-label')).toBe('Adres skopiowany');
        // The tooltip and the live region keep the visible label.
        expect(queryByRole('tooltip')?.textContent).toBe('Skopiowano');
        expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe('Skopiowano');
    });

    it('adds the class name and sx, as an object or an array, on top of its own colour', () => {
        const { getByTestId } = render(
            <>
                <CopyIconButton value={VALUE} className="mine" sx={{ color: 'rgb(1, 2, 3)' }} />
                <CopyIconButton
                    value={VALUE}
                    dataTestIdSuffix="list"
                    sx={[{ marginTop: '3px' }, { marginLeft: '5px' }]}
                />
            </>,
        );
        const object = getByTestId('ring-copyiconbutton');
        const list = getByTestId('ring-copyiconbutton-list');

        expect(object.className).toContain('ring-copyiconbutton mine');
        expect(getComputedStyle(object).color).toBe('rgb(1, 2, 3)');
        expect(getComputedStyle(list).marginTop).toBe('3px');
        expect(getComputedStyle(list).marginLeft).toBe('5px');
    });
});
