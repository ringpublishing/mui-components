import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ContentList, InputDataProps } from '../../../src/index.js';
import { renderWithTheme } from '../../test-utils/theme.js';

// ContentList observes its navigation; jsdom has no ResizeObserver.
const originalResizeObserver = globalThis.ResizeObserver;

beforeAll(() => {
    globalThis.ResizeObserver = class {
        public observe = vi.fn();

        public unobserve = vi.fn();

        public disconnect = vi.fn();
    } as unknown as typeof ResizeObserver;
});

afterAll(() => {
    globalThis.ResizeObserver = originalResizeObserver;
});

const items = (overrides: Partial<InputDataProps>[] = []): InputDataProps[] =>
    ['Intro', 'Details', 'Summary'].map((header, index) => ({
        header,
        children: <p>{`${header} body`}</p>,
        ...overrides[index],
    }));

describe('ContentList - rules', () => {
    it('names each navigation button after its item, and keeps the default id when getItemDataTestId returns undefined', () => {
        const { getByTestId } = renderWithTheme(
            <ContentList
                inputData={items()}
                getItemDataTestId={(item): string | undefined => (item.header === 'Details' ? 'details' : undefined)}
            />,
        );

        expect(getByTestId('ring-contentlist-item-0-nav').tagName).toBe('BUTTON');
        expect(getByTestId('ring-contentlist-item-0-nav').getAttribute('type')).toBe('button');
        expect(getByTestId('ring-contentlist-item-0').textContent).toContain('Intro body');
        expect(getByTestId('details').textContent).toContain('Details body');
        expect(getByTestId('details-nav').textContent).toBe('Details');
    });

    it('marks one navigation item as selected, the first by default and selectedItemIndex on start', () => {
        const selectedItems = (container: HTMLElement): (string | null)[] =>
            Array.from(container.querySelectorAll('.Mui-selected')).map((item) => item.getAttribute('data-testid'));

        const byDefault = renderWithTheme(<ContentList inputData={items()} />);

        expect(selectedItems(byDefault.container)).toEqual(['ring-contentlist-item-0-nav']);
        byDefault.unmount();

        const second = renderWithTheme(<ContentList inputData={items()} selectedItemIndex={1} />);

        expect(selectedItems(second.container)).toEqual(['ring-contentlist-item-1-nav']);
    });

    it('lets containerSx and an item’s itemSx override their own styles', () => {
        const { getByTestId } = renderWithTheme(
            <ContentList inputData={items([{ itemSx: { maxWidth: '500px' } }])} containerSx={{ paddingLeft: '5px' }} />,
        );
        const first = getByTestId('ring-contentlist-item-0');

        expect(getComputedStyle(first).maxWidth).toBe('500px');
        expect(getComputedStyle(getByTestId('ring-contentlist-item-1')).maxWidth).toBe('640px');
        expect(getComputedStyle(first.parentElement as HTMLElement).paddingLeft).toBe('5px');
    });

    it('puts beforeHeaderContent above the heading and contentHeaderAction beside it', () => {
        const { getByTestId, getByText } = renderWithTheme(
            <ContentList
                inputData={items([
                    {
                        beforeHeaderContent: <span>Banner</span>,
                        contentHeaderAction: <button type="button">Edit</button>,
                    },
                ])}
            />,
        );
        const item = getByTestId('ring-contentlist-item-0');
        const heading = item.querySelector('.MuiTypography-h6') as HTMLElement;

        expect(heading.textContent).toBe('Intro');
        expect(item.firstElementChild?.contains(getByText('Banner'))).toBe(true);
        expect(heading.nextElementSibling?.textContent).toBe('Edit');
        expect(getComputedStyle(heading.parentElement as HTMLElement).justifyContent).toBe('space-between');
    });
});
