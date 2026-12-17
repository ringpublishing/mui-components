import React from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, RenderResult, waitFor, within } from '@testing-library/react';
import { ThemeProvider, useMediaQuery } from '@mui/material';
import { DataView, DataViewProps, Detail, getCreatedTheme, RingDataGrid } from '../../../src/index.js';

vi.mock('@mui/material', async () => {
    const actual = await vi.importActual('@mui/material');

    return { ...actual, useMediaQuery: vi.fn() };
});

const STORAGE_KEY = 'ring-dataview-left-slot-width';

const setMobile = (mobile: boolean): void => {
    (useMediaQuery as ReturnType<typeof vi.fn>).mockReturnValue(mobile);
};

function renderDataView(props: DataViewProps): RenderResult {
    return render(
        <ThemeProvider theme={getCreatedTheme('light')}>
            <DataView {...props} />
        </ThemeProvider>,
    );
}

const top = (extra: Record<string, unknown> = {}): NonNullable<DataViewProps['slotProps']>['top'] =>
    ({ defaultValue: '', searchFunc: vi.fn(), ...extra }) as NonNullable<DataViewProps['slotProps']>['top'];

describe('DataView - rules', () => {
    beforeAll(() => {
        vi.stubGlobal(
            'ResizeObserver',
            class {
                public observe = vi.fn();

                public unobserve = vi.fn();

                public disconnect = vi.fn();
            },
        );
    });

    afterAll(() => {
        vi.unstubAllGlobals();
    });

    beforeEach(() => {
        setMobile(false);
        localStorage.clear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('the root', () => {
        it('carries the suffixed test id, ring-dataview, the caller’s className and sx', () => {
            const { getByTestId } = renderDataView({
                slots: { main: <div>Grid</div> },
                dataTestIdSuffix: 'articles',
                className: 'own-class',
                sx: { height: '480px' },
            });
            const root = getByTestId('ring-dataview-articles');

            expect(root.classList.contains('ring-dataview')).toBe(true);
            expect(root.classList.contains('own-class')).toBe(true);
            expect(getComputedStyle(root).height).toBe('480px');
        });
    });

    describe('the top bar', () => {
        it('is not rendered without slotProps.top', () => {
            const { queryByRole, queryByTestId } = renderDataView({
                slots: { main: <div>Grid</div>, right: <div>Details</div> },
                rightSlotOpen: true,
            });

            expect(queryByTestId('ring-searchbar')).toBeNull();
            expect(queryByRole('textbox')).toBeNull();
            expect(queryByRole('button', { name: 'Close details' })).toBeNull();
        });

        it('renders a custom top component with slotProps.top, the caller’s children, More actions and the details toggle', () => {
            const CustomTop = ({
                label,
                children,
            }: {
                label?: string;
                children?: React.ReactNode;
            }): React.JSX.Element => (
                <div data-testid="custom-top" data-label={label}>
                    {children}
                </div>
            );
            const { getByTestId } = renderDataView({
                slots: { main: <div>Grid</div>, right: <div>Details</div>, top: CustomTop as never },
                slotProps: {
                    top: top({
                        label: 'Articles',
                        children: <span>Own child</span>,
                        menuActions: [{ label: 'Export' }],
                    }),
                },
            });
            const custom = getByTestId('custom-top');

            expect(custom.getAttribute('data-label')).toBe('Articles');
            expect(
                Array.from(custom.children).map((child) => child.textContent || child.getAttribute('aria-label')),
            ).toEqual(['Own child', 'More actions', 'Open details']);
        });

        it('falls back to "More actions" for a blank menuActionsAriaLabel', () => {
            const { getByRole } = renderDataView({
                slots: { main: <div>Grid</div> },
                slotProps: { top: top({ menuActions: [{ label: 'Export' }], menuActionsAriaLabel: '   ' }) },
            });

            expect(getByRole('button', { name: 'More actions' })).toBeTruthy();
        });

        it('runs the picked menu action, closes the menu and hangs its ids off the root id', async () => {
            const onExport = vi.fn();
            const onPrint = vi.fn();
            const { getByRole, getByTestId, queryByRole } = renderDataView({
                slots: { main: <div>Grid</div>, right: <div>Details</div> },
                dataTestIdSuffix: 'articles',
                slotProps: {
                    top: top({
                        menuActions: [
                            { label: 'Export', onClick: onExport },
                            { label: 'Print', onClick: onPrint },
                        ],
                    }),
                },
            });

            expect(getByTestId('ring-dataview-articles-actions')).toBe(getByRole('button', { name: 'More actions' }));
            expect(getByTestId('ring-dataview-articles-toggle-right-slot')).toBe(
                getByRole('button', { name: 'Open details' }),
            );

            fireEvent.click(getByRole('button', { name: 'More actions' }));

            expect(getByTestId('ring-dataview-articles-actions-menu-item-1').textContent?.trim()).toBe('Print');

            fireEvent.click(getByRole('menuitem', { name: 'Print' }));

            expect(onPrint).toHaveBeenCalledTimes(1);
            expect(onExport).not.toHaveBeenCalled();
            await waitFor(() => expect(queryByRole('menu')).toBeNull());
        });
    });

    describe('the details toggle', () => {
        it.each([
            { open: true, name: 'Close details', next: false },
            { open: false, name: 'Open details', next: true },
        ])('reads $name with aria-pressed=$open and asks for $next', ({ open, name, next }) => {
            const setRightSlotOpen = vi.fn();
            const { getByRole } = renderDataView({
                slots: { main: <div>Grid</div>, right: <div>Details</div> },
                slotProps: { top: top() },
                rightSlotOpen: open,
                setRightSlotOpen,
            });
            const toggle = getByRole('button', { name });

            expect(toggle.getAttribute('aria-pressed')).toBe(String(open));

            fireEvent.click(toggle);

            expect(setRightSlotOpen).toHaveBeenCalledWith(next);
        });

        it('does nothing without setRightSlotOpen', () => {
            const { getByRole } = renderDataView({
                slots: { main: <div>Grid</div>, right: <div>Details</div> },
                slotProps: { top: top() },
                rightSlotOpen: false,
            });

            fireEvent.click(getByRole('button', { name: 'Open details' }));

            expect(getByRole('button', { name: 'Open details' }).getAttribute('aria-pressed')).toBe('false');
        });

        it('is not rendered on a narrow screen', () => {
            setMobile(true);
            const { queryByRole } = renderDataView({
                slots: { main: <div>Grid</div>, right: <div>Details</div> },
                slotProps: { top: top() },
                rightSlotOpen: true,
            });

            expect(queryByRole('button', { name: 'Close details' })).toBeNull();
            expect(queryByRole('button', { name: 'Open details' })).toBeNull();
        });
    });

    describe('on a narrow screen', () => {
        const slots = (): DataViewProps['slots'] => ({
            main: <div>Grid</div>,
            left: <div>Filters content</div>,
            right: <div>Details content</div>,
        });
        const labels = { openSlotsOnMobileLabels: { rightSlot: 'Show details', leftSlot: 'Show filters' } };

        beforeEach(() => {
            setMobile(true);
        });

        it('starts the menu with the details and filters items, then the caller’s actions', () => {
            const { getByRole, getAllByRole } = renderDataView({
                slots: slots(),
                slotProps: { top: top({ ...labels, menuActions: [{ label: 'Export' }] }) },
            });

            fireEvent.click(getByRole('button', { name: 'More actions' }));

            expect(getAllByRole('menuitem').map((item) => item.textContent?.trim())).toEqual([
                'Show details',
                'Show filters',
                'Export',
            ]);
        });

        it('opens the details drawer from the menu and closes it with its Close button', async () => {
            const { getByRole, queryByText, getByText } = renderDataView({
                slots: slots(),
                slotProps: { top: top(labels) },
            });

            expect(queryByText('Details content')).toBeNull();

            fireEvent.click(getByRole('button', { name: 'More actions' }));
            fireEvent.click(getByRole('menuitem', { name: 'Show details' }));

            const drawer = getByText('Details content').closest('.ring-drawer') as HTMLElement;

            fireEvent.click(within(drawer).getByRole('button', { name: 'Close' }));

            await waitFor(() => expect(queryByText('Details content')).toBeNull());
        });

        it('opens the filters drawer at the left slot width', () => {
            const { getByRole, getByText } = renderDataView({
                slots: slots(),
                slotProps: { top: top(labels) },
                leftSlotWidth: 260,
            });

            fireEvent.click(getByRole('button', { name: 'More actions' }));
            fireEvent.click(getByRole('menuitem', { name: 'Show filters' }));

            const paper = getByText('Filters content').closest('.MuiDrawer-paper') as HTMLElement;

            expect(getComputedStyle(paper).width).toBe('260px');
        });

        it('asks a controlled filters drawer to open instead of opening it', () => {
            const onMobileLeftSlotOpen = vi.fn();
            const { getByRole, queryByText } = renderDataView({
                slots: slots(),
                slotProps: { top: top(labels) },
                isMobileLeftSlotOpen: false,
                onMobileLeftSlotOpen,
            });

            fireEvent.click(getByRole('button', { name: 'More actions' }));
            fireEvent.click(getByRole('menuitem', { name: 'Show filters' }));

            expect(onMobileLeftSlotOpen).toHaveBeenCalledWith(true);
            expect(queryByText('Filters content')).toBeNull();
        });

        it('leaves closing a Detail in the drawer to the drawer’s own Close button', () => {
            const { getAllByRole } = renderDataView({
                slots: { main: <div>Grid</div>, right: <Detail main={{ title: 'Story', onCloseClick: vi.fn() }} /> },
                isMobileRightSlotOpen: true,
                onMobileRightSlotOpen: vi.fn(),
            });

            expect(getAllByRole('button', { name: 'Close' })).toHaveLength(1);
        });
    });

    describe('the left slot on a wide screen', () => {
        const withGrid = (props: Partial<DataViewProps> = {}): RenderResult =>
            renderDataView({
                slots: {
                    main: <RingDataGrid columns={[]} rows={[]} totalRowCount={0} showRingToolbar={true} />,
                    left: <div>Filters content</div>,
                },
                ...props,
            });

        it('asks setLeftSlotOpen to close it from the toolbar toggle', () => {
            const setLeftSlotOpen = vi.fn();
            const { getByTestId } = withGrid({ leftSlotOpen: true, setLeftSlotOpen });

            fireEvent.click(getByTestId('ring-datatoolbar-toggle-left-slot'));

            expect(setLeftSlotOpen).toHaveBeenCalledWith(false);
        });

        it('is not rendered while leftSlotOpen is false', () => {
            const { queryByText } = withGrid({ leftSlotOpen: false, setLeftSlotOpen: vi.fn() });

            expect(queryByText('Filters content')).toBeNull();
        });

        it('has no toolbar toggle on a narrow screen', () => {
            setMobile(true);
            const { queryByTestId } = withGrid();

            expect(queryByTestId('ring-datatoolbar-toggle-left-slot')).toBeNull();
        });
    });

    describe('the left slot width with dynamic width', () => {
        const widthOfLeftSlot = (utils: RenderResult): string =>
            getComputedStyle(utils.getByText('Filters content').parentElement as HTMLElement).width;
        const renderWithWidth = (dynamic: Record<string, unknown>, leftSlotWidth?: number): RenderResult =>
            renderDataView({
                slots: { main: <div>Grid</div>, left: <div>Filters content</div> },
                leftSlotWidth,
                leftSlotDynamicWidth: { enabled: true, ...dynamic },
            });

        it.each([
            { name: 'raises a width below the minimum to it', width: 100, expected: '220px' },
            { name: 'lowers a width above the maximum to it', width: 1000, expected: '444px' },
        ])('$name', ({ width, expected }) => {
            expect(widthOfLeftSlot(renderWithWidth({}, width))).toBe(expected);
        });

        it('starts from the width stored in localStorage, kept within the limits', () => {
            localStorage.setItem(STORAGE_KEY, '300');
            expect(widthOfLeftSlot(renderWithWidth({}, 240))).toBe('300px');
        });

        it('ignores a stored value that is not a number', () => {
            localStorage.setItem(STORAGE_KEY, 'wide');
            expect(widthOfLeftSlot(renderWithWidth({}, 240))).toBe('240px');
        });

        it('renders when localStorage cannot be read', () => {
            vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
                throw new Error('blocked');
            });

            expect(widthOfLeftSlot(renderWithWidth({}, 240))).toBe('240px');
        });

        it('has a resize handle only with dynamic width', () => {
            const enabled = renderWithWidth({});

            expect(enabled.container.querySelector('#resize')).not.toBeNull();
            enabled.unmount();

            const disabled = renderDataView({
                slots: { main: <div>Grid</div>, left: <div>Filters content</div> },
            });

            expect(disabled.container.querySelector('#resize')).toBeNull();
        });
    });

    describe('a window resize', () => {
        // jsdom measures every box as 0 wide, so a resize always finds the main area below its minimum.
        const resize = (): void => {
            fireEvent(window, new Event('resize'));
        };

        it('stores no width without dynamic width', () => {
            renderDataView({ slots: { main: <div>Grid</div>, left: <div>Filters content</div> } });

            resize();

            expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
        });

        it('handles a resize with dynamic width and no onChange', () => {
            renderDataView({
                slots: { main: <div>Grid</div>, left: <div>Filters content</div> },
                leftSlotDynamicWidth: { enabled: true },
            });

            expect(resize).not.toThrow();
        });

        it('leaves closed filters alone', () => {
            const { queryByText } = renderDataView({
                slots: { main: <div>Grid</div>, left: <div>Filters content</div> },
                leftSlotOpen: false,
                setLeftSlotOpen: vi.fn(),
            });

            expect(resize).not.toThrow();
            expect(queryByText('Filters content')).toBeNull();
        });
    });

    it.each([false, true])('reports the screen size %s to onScreenSizeChange', (mobile) => {
        setMobile(mobile);
        const onScreenSizeChange = vi.fn();

        renderDataView({ slots: { main: <div>Grid</div> }, onScreenSizeChange });

        expect(onScreenSizeChange).toHaveBeenCalledWith(mobile);
    });

    describe('the bottom bar', () => {
        it('renders no default bar without a selection', () => {
            const { queryByText } = renderDataView({ slots: { main: <div>Grid</div> } });

            expect(queryByText(/selected/)).toBeNull();
        });

        it('renders a custom bar with its props, and a toggle that collapses it', async () => {
            const CustomBar = ({ note }: { note?: string }): React.JSX.Element => <div>Custom bar: {note}</div>;
            const { getByText } = renderDataView({
                slots: { main: <div>Grid</div>, bottom: CustomBar as never },
                slotProps: { bottom: { note: 'three items' } },
            });

            expect(getByText('Custom bar: three items')).toBeTruthy();

            fireEvent.click(getByText('Hide'));

            expect(getByText('Show')).toBeTruthy();
            await waitFor(() =>
                expect(getByText('Custom bar: three items').closest('.MuiCollapse-root')?.className).toMatch(
                    /MuiCollapse-hidden|MuiCollapse-exited/,
                ),
            );
        });

        it('renders no toggle with showVisibilityToggle false', () => {
            const CustomBar = (): React.JSX.Element => <div>Custom bar</div>;
            const { queryByText } = renderDataView({
                slots: { main: <div>Grid</div>, bottom: CustomBar as never },
                slotProps: { bottom: { showVisibilityToggle: false } },
            });

            expect(queryByText('Hide')).toBeNull();
        });
    });
});
