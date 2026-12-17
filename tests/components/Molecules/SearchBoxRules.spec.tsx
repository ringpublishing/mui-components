import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SearchBox, SearchBoxField } from '../../../src/components/Molecules/SearchBox/SearchBox.js';
import { renderWithTheme, WithRingThemeHOC } from '../../test-utils/theme.js';

const input = (): HTMLInputElement => screen.getByTestId('ring-searchbox-input') as HTMLInputElement;
const outline = (): HTMLElement =>
    screen.getByTestId('ring-searchbox').querySelector('.MuiOutlinedInput-notchedOutline') as HTMLElement;

describe('SearchBox rules', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('takes sx as an object, an array or a function on top of its own styles', () => {
        const { rerender } = renderWithTheme(<SearchBox value="" onChange={vi.fn()} sx={{ marginTop: '3px' }} />);
        const style = (): CSSStyleDeclaration => getComputedStyle(screen.getByTestId('ring-searchbox'));

        expect(style().marginTop).toBe('3px');
        expect(style().display).toBe('flex');

        rerender(WithRingThemeHOC(<SearchBox value="" onChange={vi.fn()} sx={[{ marginTop: '5px' }]} />));

        expect(style().marginTop).toBe('5px');

        rerender(WithRingThemeHOC(<SearchBox value="" onChange={vi.fn()} sx={(): object => ({ marginTop: '7px' })} />));

        expect(style().marginTop).toBe('7px');
    });

    it('drops a pending search when it goes away', () => {
        vi.useFakeTimers();
        const searchFunc = vi.fn();
        const { unmount } = renderWithTheme(<SearchBox defaultValue="" searchFunc={searchFunc} />);

        act(() => {
            vi.advanceTimersByTime(500);
        });
        searchFunc.mockClear();
        fireEvent.change(input(), { target: { value: 'news' } });
        unmount();
        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(searchFunc).not.toHaveBeenCalled();
    });

    it('offers to clear only when asked and only with a value, under the caller’s tooltip', async () => {
        const { rerender } = renderWithTheme(<SearchBox value="news" onChange={vi.fn()} />);

        expect(screen.queryByTestId('ring-searchbox-clear')).toBeNull();

        rerender(WithRingThemeHOC(<SearchBox value="" onChange={vi.fn()} withClearButton={true} />));
        expect(screen.queryByTestId('ring-searchbox-clear')).toBeNull();

        rerender(WithRingThemeHOC(<SearchBox defaultValue="" searchFunc={vi.fn()} withClearButton={true} />));
        expect(screen.queryByTestId('ring-searchbox-clear')).toBeNull();

        rerender(
            WithRingThemeHOC(
                <SearchBox value="news" onChange={vi.fn()} withClearButton={true} labels={{ clear: 'Wyczyść' }} />,
            ),
        );
        fireEvent.mouseOver(screen.getByTestId('ring-searchbox-clear'));

        expect((await screen.findByRole('tooltip')).textContent).toBe('Wyczyść');
    });

    it('clears a controlled field through onChange', () => {
        const onChange = vi.fn();

        renderWithTheme(<SearchBox value="news" onChange={onChange} withClearButton={true} />);
        fireEvent.click(screen.getByTestId('ring-searchbox-clear'));

        expect(onChange).toHaveBeenCalledWith('');
    });

    it('keeps the search icon highlighted after the pointer leaves a field with a value', () => {
        renderWithTheme(<SearchBox defaultValue="" searchFunc={vi.fn()} />);
        const icon = screen.getByTestId('ring-searchbox-search');
        const idle = getComputedStyle(icon).color;

        fireEvent.focus(input());
        const highlighted = getComputedStyle(icon).color;

        fireEvent.change(input(), { target: { value: 'news' } });
        fireEvent.blur(input());

        expect(highlighted).not.toBe(idle);
        expect(getComputedStyle(icon).color).toBe(highlighted);
    });

    it('draws no outline when borderless, as the search bar and the trees use it', () => {
        const { rerender } = renderWithTheme(<SearchBoxField value="" onChange={vi.fn()} />);

        expect(getComputedStyle(outline()).borderTopStyle).toBe('solid');

        rerender(WithRingThemeHOC(<SearchBoxField value="" onChange={vi.fn()} isBorderless={true} />));

        expect(getComputedStyle(outline()).borderTopStyle).not.toBe('solid');
    });
});
