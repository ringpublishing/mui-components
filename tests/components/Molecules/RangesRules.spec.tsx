import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import {
    Ranges,
    type RangeDefinitions,
    type RangesApiRef,
    type RangesLabels,
    type RangesProps,
} from '../../../src/components/Molecules/Ranges/Ranges.js';
import { renderWithTheme } from '../../test-utils/theme.js';

const definitions: RangeDefinitions = {
    views: { label: 'Views', order: 0, rangeBounds: { min: 10, max: 100 } },
    size: {
        label: 'Size',
        order: 1,
        rangeOptions: [
            { value: 1000, label: '1K', order: 0 },
            { value: 5000, label: '5K', order: 1 },
            { value: 10000, label: '10K', order: 2 },
        ],
    },
    words: { label: 'Words', order: 2 },
};

const labels: RangesLabels = {
    rangeSelect: 'Range',
    addRangeButton: 'Add range',
    removeRangeButton: 'Remove',
    fromInput: 'From',
    toInput: 'To',
    valueTooLowError: 'Min value is ',
    valueTooHighError: 'Max value is ',
    valueRequiredError: 'Field is required',
    invalidRangeError: 'From is above To',
};

function setup(props: Partial<RangesProps> = {}): { onChange: ReturnType<typeof vi.fn<RangesProps['onChange']>> } {
    const onChange = vi.fn<RangesProps['onChange']>();

    renderWithTheme(<Ranges rangeDefinitions={definitions} labels={labels} onChange={onChange} {...props} />);

    return { onChange };
}

/** The range selects of all rows, top to bottom; the empty row's select has no value. */
const rangeSelects = (): HTMLInputElement[] =>
    screen.getAllByRole('combobox').filter((element) => element.tagName === 'INPUT') as HTMLInputElement[];

const field = (code: string, side: 'from' | 'to'): HTMLInputElement =>
    screen.getByTestId(`ring-ranges-item-${code}-${side}`) as HTMLInputElement;

const type = (input: HTMLElement, value: string): void => {
    fireEvent.change(input, { target: { value } });
};

/** The helper text under a number field. */
const messageOf = (input: HTMLElement): string | undefined => {
    const id = input.getAttribute('aria-describedby');

    return id ? document.getElementById(id)?.textContent : undefined;
};

const openRangeList = (select: HTMLElement): HTMLElement[] => {
    fireEvent.mouseDown(select);

    return screen.getAllByRole('option');
};

const pickRange = (select: HTMLElement, name: string): void => {
    openRangeList(select);
    fireEvent.click(screen.getByRole('option', { name }));
};

/** The options of the From or To list of a range with `rangeOptions`. */
const openValueList = (code: string, side: 'from' | 'to'): string[] => {
    fireEvent.mouseDown(within(screen.getByTestId(`ring-ranges-item-${code}-select-${side}`)).getByRole('combobox'));

    return screen.getAllByRole('option').map((option) => option.textContent ?? '');
};

const pickValue = (code: string, side: 'from' | 'to', name: string): void => {
    openValueList(code, side);
    fireEvent.click(screen.getByRole('option', { name }));
};

describe('Ranges rules', () => {
    it('starts with an empty row whose fields wait for a range, and adds the chosen range after the others', () => {
        const { onChange } = setup();

        expect(rangeSelects().map((select) => select.value)).toEqual(['']);
        expect((screen.getByLabelText('From') as HTMLInputElement).disabled).toBe(true);
        expect((screen.getByLabelText('To') as HTMLInputElement).disabled).toBe(true);
        expect(screen.queryByRole('button', { name: 'Add range' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();

        pickRange(rangeSelects()[0], 'Views');

        expect(onChange).toHaveBeenLastCalledWith({ views: { order: 0 } });
        expect(field('views', 'from').disabled).toBe(false);
        expect(rangeSelects().map((select) => select.value)).toEqual(['Views']);

        fireEvent.click(screen.getByRole('button', { name: 'Add range' }));

        expect(rangeSelects().map((select) => select.value)).toEqual(['Views', '']);
        expect(screen.queryByRole('button', { name: 'Add range' })).toBeNull();

        pickRange(rangeSelects()[1], 'Size');

        expect(onChange).toHaveBeenLastCalledWith({ views: { order: 0 }, size: { order: 1 } });
    });

    it('marks the range of a row as chosen in its list, and ranges already applied as unavailable', () => {
        setup({ initialState: { views: { order: 0 }, size: { order: 1 } } });

        const state = (option: HTMLElement): string =>
            `${option.textContent}:${option.getAttribute('aria-selected')}:${option.getAttribute('aria-disabled')}`;

        expect(openRangeList(rangeSelects()[0]).map(state)).toEqual([
            'Views:true:true',
            'Size:false:true',
            'Words:false:false',
        ]);
    });

    it('offers another row only below the limit and while a definition is left', () => {
        setup({ initialState: { views: { order: 0 }, size: { order: 1 } }, maxAppliedRanges: 2 });

        expect(screen.queryByRole('button', { name: 'Add range' })).toBeNull();

        pickRange(rangeSelects()[0], 'Words');

        expect(screen.queryByRole('button', { name: 'Add range' })).toBeNull();
    });

    it('offers no row when every definition is applied', () => {
        setup({ initialState: { views: { order: 0 }, size: { order: 1 }, words: { order: 2 } } });

        expect(screen.queryByRole('button', { name: 'Add range' })).toBeNull();
    });

    it('shows the rows by their order, whatever the order of the keys', () => {
        setup({ initialState: { words: { order: 2 }, size: { order: 1 }, views: { order: 0 } } });

        expect(rangeSelects().map((select) => select.value)).toEqual(['Views', 'Size', 'Words']);
    });

    it('replaces the range of a row in place, without its values', () => {
        const { onChange } = setup({ initialState: { views: { order: 0, from: 20 }, words: { order: 1, to: 7 } } });

        pickRange(rangeSelects()[0], 'Size');

        expect(onChange.mock.lastCall?.[0]).toStrictEqual({ words: { order: 1, to: 7 }, size: { order: 0 } });
        expect(rangeSelects().map((select) => select.value)).toEqual(['Size', 'Words']);
    });

    it('closes the gap in the order when a row is removed, and leaves an empty row after the last one', () => {
        const { onChange } = setup({
            initialState: { views: { order: 0 }, size: { order: 1 }, words: { order: 2 } },
        });

        fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[1]);

        expect(onChange.mock.lastCall?.[0]).toStrictEqual({ views: { order: 0 }, words: { order: 1 } });
        expect(rangeSelects().map((select) => select.value)).toEqual(['Views', 'Words']);

        fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0]);
        fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

        expect(onChange.mock.lastCall?.[0]).toStrictEqual({});
        expect(rangeSelects().map((select) => select.value)).toEqual(['']);
    });

    it('shows an empty row after setRanges with nothing, and none after setRanges with a range', () => {
        const apiRef = createRef<RangesApiRef>();

        setup({ apiRef, initialState: { views: { order: 0 } } });

        act(() => apiRef.current?.setRanges({}));

        expect(rangeSelects().map((select) => select.value)).toEqual(['']);

        act(() => apiRef.current?.setRanges({ words: { order: 0 } }));

        expect(rangeSelects().map((select) => select.value)).toEqual(['Words']);
    });

    it('goes back to the initial rows on resetRanges, or to one empty row when there were none', () => {
        const apiRef = createRef<RangesApiRef>();

        setup({ apiRef, initialState: { views: { order: 0 } } });
        fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
        act(() => apiRef.current?.resetRanges());

        expect(rangeSelects().map((select) => select.value)).toEqual(['Views']);
    });

    it('goes back to one empty row on resetRanges when it started without ranges', () => {
        const apiRef = createRef<RangesApiRef>();

        setup({ apiRef });
        pickRange(rangeSelects()[0], 'Views');
        act(() => apiRef.current?.resetRanges());

        expect(rangeSelects().map((select) => select.value)).toEqual(['']);
        expect(apiRef.current?.getRanges()).toEqual({});
    });

    it('accepts values on the bounds and a range of one value', () => {
        const { onChange } = setup({ initialState: { views: { order: 0 } } });

        type(field('views', 'from'), '10');
        type(field('views', 'to'), '10');

        expect(onChange.mock.lastCall?.[0]).toStrictEqual({ views: { order: 0, from: 10, to: 10 } });

        type(field('views', 'to'), '100');
        type(field('views', 'from'), '100');

        expect(onChange.mock.lastCall?.[0]).toStrictEqual({ views: { order: 0, from: 100, to: 100 } });
        expect(messageOf(field('views', 'from'))).toBeUndefined();
        expect(messageOf(field('views', 'to'))).toBeUndefined();
    });

    it.each([
        { side: 'from', value: '101', message: 'Max value is 100' },
        { side: 'to', value: '101', message: 'Max value is 100' },
        { side: 'from', value: '9', message: 'Min value is 10' },
        { side: 'to', value: '9', message: 'Min value is 10' },
    ] as const)('reports $value in $side under that field and keeps it from onChange', ({ side, value, message }) => {
        const { onChange } = setup({ initialState: { views: { order: 0 } } });
        const other = side === 'from' ? 'to' : 'from';

        type(field('views', side), value);

        expect(messageOf(field('views', side))).toBe(message);
        expect(field('views', side).getAttribute('aria-invalid')).toBe('true');
        expect(messageOf(field('views', other))).toBeUndefined();
        expect(onChange).not.toHaveBeenCalled();

        type(field('views', side), '50');

        expect(messageOf(field('views', side))).toBeUndefined();
        expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('reports From above To under the field that was changed last', () => {
        const { onChange } = setup({ initialState: { views: { order: 0, from: 30, to: 40 } } });

        type(field('views', 'from'), '50');

        expect(messageOf(field('views', 'from'))).toBe('From is above To');
        expect(messageOf(field('views', 'to'))).toBeUndefined();

        type(field('views', 'from'), '30');
        type(field('views', 'to'), '20');

        expect(messageOf(field('views', 'to'))).toBe('From is above To');
        expect(messageOf(field('views', 'from'))).toBeUndefined();
        expect(onChange.mock.calls.map(([ranges]) => ranges.views)).toEqual([{ order: 0, from: 30, to: 40 }]);
    });

    it('reports a value out of bounds rather than From above To', () => {
        setup({ initialState: { views: { order: 0, to: 40 } } });

        type(field('views', 'from'), '150');

        expect(messageOf(field('views', 'from'))).toBe('Max value is 100');
    });

    it('takes an emptied field out of the range, and asks for it when the range is required', () => {
        const required = { ...definitions, words: { label: 'Words', order: 2, required: true } };
        const { onChange } = setup({
            rangeDefinitions: required,
            initialState: { views: { order: 0, from: 20, to: 30 }, words: { order: 1, from: 2, to: 3 } },
        });

        type(field('views', 'from'), '');
        type(field('views', 'to'), '');

        expect(onChange.mock.lastCall?.[0].views).toStrictEqual({ order: 0, from: undefined, to: undefined });

        onChange.mockClear();
        type(field('words', 'from'), '');

        expect(messageOf(field('words', 'from'))).toBe('Field is required');
        expect(messageOf(field('words', 'to'))).toBeUndefined();

        type(field('words', 'from'), '2');
        type(field('words', 'to'), '');

        expect(messageOf(field('words', 'to'))).toBe('Field is required');
        expect(messageOf(field('words', 'from'))).toBeUndefined();
        expect(onChange.mock.calls.map(([ranges]) => ranges.words)).toEqual([{ order: 1, from: 2, to: 3 }]);
    });

    it('offers From values up to the chosen To and To values from the chosen From, with a dash to clear', () => {
        const { onChange } = setup({ initialState: { size: { order: 0, from: 5000 } } });

        expect(openValueList('size', 'to')).toEqual(['-', '5K', '10K']);

        fireEvent.click(screen.getByRole('option', { name: '5K' }));

        expect(onChange.mock.lastCall?.[0]).toStrictEqual({ size: { order: 0, from: 5000, to: 5000 } });
        expect(screen.getByTestId('ring-ranges-item-size-select-to').textContent).toContain('5K');
        expect(openValueList('size', 'from')).toEqual(['-', '1K', '5K']);

        fireEvent.click(screen.getByRole('option', { name: '-' }));

        expect(onChange.mock.lastCall?.[0]).toStrictEqual({ size: { order: 0, from: undefined, to: 5000 } });

        pickValue('size', 'to', '-');

        expect(onChange.mock.lastCall?.[0]).toStrictEqual({ size: { order: 0, from: undefined, to: undefined } });
    });

    it('shows the values of an applied range in its lists', () => {
        setup({ initialState: { size: { order: 0, from: 1000, to: 10000 } } });

        expect(screen.getByTestId('ring-ranges-item-size-select-from').textContent).toContain('1K');
        expect(screen.getByTestId('ring-ranges-item-size-select-to').textContent).toContain('10K');
    });

    it('offers no dash for a required range and marks its missing values as errors', () => {
        const required: RangeDefinitions = { size: { ...definitions.size, required: true } };

        setup({ rangeDefinitions: required, initialState: { size: { order: 0 } } });

        const messages = screen.getAllByText('Field is required');

        expect(messages.map((message) => message.className.includes('Mui-error'))).toEqual([true, true]);
        expect(openValueList('size', 'from')).toEqual(['1K', '5K', '10K']);

        fireEvent.click(screen.getByRole('option', { name: '1K' }));

        expect(screen.getAllByText('Field is required')).toHaveLength(1);
        expect(openValueList('size', 'to')).toEqual(['1K', '5K', '10K']);
    });

    it('names the root and the fields after the suffix, and keeps the class name and sx of the caller', () => {
        setup({
            dataTestIdSuffix: 'filters',
            className: 'mine',
            sx: { marginTop: '3px' },
            initialState: { views: { order: 0 }, size: { order: 1 } },
        });

        const root = screen.getByTestId('ring-ranges-filters');

        expect(root.className).toContain('ring-ranges mine');
        expect(getComputedStyle(root).marginTop).toBe('3px');
        expect(getComputedStyle(root).width).toBe('100%');
        expect(screen.getByTestId('ring-ranges-filters-item-views-from')).toBeDefined();
        expect(screen.getByTestId('ring-ranges-filters-item-views-to')).toBeDefined();
        expect(screen.getByTestId('ring-ranges-filters-item-size-select-from')).toBeDefined();
        expect(screen.getByTestId('ring-autocomplete-filters-views-range-select-input')).toBe(rangeSelects()[0]);
    });
});
