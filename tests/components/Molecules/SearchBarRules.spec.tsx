import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { SearchBar } from '../../../src/components/Molecules/SearchBar/SearchBar.js';
import { renderWithTheme } from '../../test-utils/theme.js';

describe('SearchBar rules', () => {
    it('gives the bar and its field the same test id suffix', () => {
        renderWithTheme(<SearchBar value="" onChange={vi.fn()} dataTestIdSuffix="articles" />);

        expect(
            screen.getByTestId('ring-searchbar-articles').contains(screen.getByTestId('ring-searchbox-articles')),
        ).toBe(true);
        expect(screen.getByTestId('ring-searchbox-articles-input')).toBeDefined();
    });

    it('passes the value, the labels and the change to its field', () => {
        const onChange = vi.fn();

        renderWithTheme(<SearchBar value="cats" onChange={onChange} labels={{ placeholder: 'Find an article' }} />);

        const input = screen.getByTestId('ring-searchbox-input') as HTMLInputElement;

        expect(input.value).toBe('cats');
        expect(input.placeholder).toBe('Find an article');

        fireEvent.change(input, { target: { value: 'dogs' } });

        expect(onChange).toHaveBeenCalledWith('dogs');
    });

    it('puts the children after the field, in their order, in a row of their own', () => {
        renderWithTheme(
            <SearchBar value="" onChange={vi.fn()}>
                <button>First</button>
                <button>Second</button>
            </SearchBar>,
        );

        const bar = screen.getByTestId('ring-searchbar');
        const stack = bar.querySelector('.ring-search-bar-children-stack') as HTMLElement;

        expect(Array.from(bar.children)).toEqual([screen.getByTestId('ring-searchbox'), stack]);
        expect(Array.from(stack.children).map((child) => child.textContent)).toEqual(['First', 'Second']);
        expect(getComputedStyle(stack).flexDirection).toBe('row');
        expect(getComputedStyle(stack).alignItems).toBe('center');
    });

    it('keeps the class name and sx of the caller on the bar, on top of its own padding and bottom line', () => {
        renderWithTheme(
            <>
                <SearchBar value="" onChange={vi.fn()} dataTestIdSuffix="own" />
                <SearchBar value="" onChange={vi.fn()} className="mine" sx={{ paddingLeft: '3px' }} />
            </>,
        );

        const own = getComputedStyle(screen.getByTestId('ring-searchbar-own'));
        const bar = screen.getByTestId('ring-searchbar');

        expect(own.padding).toBe('8px 8px 8px 16px');
        expect(own.borderBottomWidth).toBe('1px');
        expect(own.borderBottomStyle).toBe('solid');
        expect(own.justifyContent).toBe('space-between');
        expect(bar.className).toContain('ring-search-bar mine');
        expect(getComputedStyle(bar).paddingLeft).toBe('3px');
        expect(getComputedStyle(bar).paddingTop).toBe('8px');
        // The caller's sx stays on the bar: the field keeps growing into the free width.
        expect(getComputedStyle(screen.getByTestId('ring-searchbox')).flexGrow).toBe('1');
    });
});
