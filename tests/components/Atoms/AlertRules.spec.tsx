import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Alert } from '../../../src/components/Atoms/Alert/Alert.js';
import { renderWithTheme, WithRingThemeHOC } from '../../test-utils/theme.js';

/** The box that holds the title and the description. */
const textOf = (root: HTMLElement): HTMLElement =>
    root.querySelector('.MuiAlert-message > div > div:first-child') as HTMLElement;

describe('Alert rules', () => {
    it('names the action and the close button after the root id', () => {
        const { getByTestId } = renderWithTheme(
            <Alert
                dataTestIdSuffix="main"
                title="Saved"
                action={{ label: 'Undo', onClick: vi.fn() }}
                onClose={vi.fn()}
            />,
        );

        expect(getByTestId('ring-alert-main-action').textContent).toBe('Undo');
        expect(getByTestId('ring-alert-main-close').getAttribute('aria-label')).toBe('Close');
    });

    it('is outlined whatever the theme sets, info by default, with the theme icon unless told otherwise', () => {
        const { getByTestId, rerender } = renderWithTheme(<Alert title="Saved" />);
        const root = getByTestId('ring-alert');

        expect(root.className).toContain('MuiAlert-outlined');
        expect(root.className).toContain('MuiAlert-colorInfo');
        expect(root.querySelector('.MuiAlert-icon svg')).not.toBeNull();

        rerender(WithRingThemeHOC(<Alert title="Saved" severity="error" icon={false} />));

        expect(getByTestId('ring-alert').className).toContain('MuiAlert-colorError');
        expect(getByTestId('ring-alert').querySelector('.MuiAlert-icon')).toBeNull();
    });

    it("takes the background of its severity from the theme's alert colours", () => {
        const { getByTestId, rerender } = renderWithTheme(<Alert title="Saved" />);

        expect(getComputedStyle(getByTestId('ring-alert')).backgroundColor).toBe('rgb(224, 245, 253)');

        rerender(WithRingThemeHOC(<Alert title="Saved" severity="error" />));

        expect(getComputedStyle(getByTestId('ring-alert')).backgroundColor).toBe('rgb(253, 233, 235)');
    });

    it('takes sx as an object, an array or a function on top of its own styles, and forwards the ref', () => {
        const ref = createRef<HTMLDivElement>();
        const { getByTestId, rerender } = renderWithTheme(<Alert ref={ref} title="Saved" sx={{ marginTop: '3px' }} />);
        const style = (): CSSStyleDeclaration => getComputedStyle(getByTestId('ring-alert'));

        expect(ref.current).toBe(getByTestId('ring-alert'));
        expect(style().marginTop).toBe('3px');
        expect(style().width).toBe('100%');

        rerender(WithRingThemeHOC(<Alert title="Saved" sx={[{ marginTop: '5px' }, { marginBottom: '6px' }]} />));

        expect(style().marginTop).toBe('5px');
        expect(style().marginBottom).toBe('6px');

        rerender(WithRingThemeHOC(<Alert title="Saved" sx={(): object => ({ marginTop: '7px' })} />));

        expect(style().marginTop).toBe('7px');
    });

    it('puts the title above the description, or beside it without side borders when inline', () => {
        const { getByTestId, rerender } = renderWithTheme(<Alert title="Saved" description="All changes kept." />);
        const text = (): CSSStyleDeclaration => getComputedStyle(textOf(getByTestId('ring-alert')));

        expect(text().flexDirection).toBe('column');
        expect(text().gap).toBe('4px');
        expect(getComputedStyle(getByTestId('ring-alert')).borderLeftWidth).not.toBe('0px');

        rerender(WithRingThemeHOC(<Alert title="Saved" description="All changes kept." layoutVariant="inline" />));

        expect(text().flexDirection).toBe('row');
        expect(text().alignItems).toBe('center');
        expect(text().gap).toBe('8px');
        expect(getComputedStyle(getByTestId('ring-alert')).borderLeftWidth).toBe('0px');
        expect(getComputedStyle(getByTestId('ring-alert')).borderRadius).toBe('0');

        rerender(WithRingThemeHOC(<Alert title="Saved" layoutVariant="inline" />));

        expect(text().gap).toBe('0px');
    });

    it('adds no row under the text when the action goes to the bottom but there is none', () => {
        const { getByTestId } = renderWithTheme(<Alert title="Saved" actionsPlacement="bottom" onClose={vi.fn()} />);
        const stack = getByTestId('ring-alert').querySelector('.MuiAlert-message > div') as HTMLElement;

        expect(stack.children).toHaveLength(1);
        expect(stack.querySelector('[data-testid="ring-alert-close"]')).not.toBeNull();
    });

    it('renders a link action as a link and a button action as a button, with the caller’s props and sx', () => {
        const { getByTestId, rerender } = renderWithTheme(
            <Alert
                title="Saved"
                action={{
                    label: 'Open',
                    href: 'https://example.com/report',
                    buttonProps: { target: '_blank', sx: { marginLeft: '3px' } },
                }}
            />,
        );
        const action = (): HTMLElement => getByTestId('ring-alert-action');

        expect(action().tagName).toBe('A');
        expect(action().getAttribute('href')).toBe('https://example.com/report');
        expect(action().getAttribute('target')).toBe('_blank');
        expect(action().hasAttribute('type')).toBe(false);
        expect(getComputedStyle(action()).marginLeft).toBe('3px');
        expect(getComputedStyle(action()).textTransform).toBe('none');

        rerender(WithRingThemeHOC(<Alert title="Saved" action={{ label: 'Undo', onClick: vi.fn() }} />));

        expect(action().tagName).toBe('BUTTON');
        expect(action().getAttribute('type')).toBe('button');

        rerender(
            WithRingThemeHOC(
                <Alert title="Saved" action={{ label: 'Send', onClick: vi.fn(), buttonProps: { type: 'submit' } }} />,
            ),
        );

        expect(action().getAttribute('type')).toBe('submit');
    });
});
