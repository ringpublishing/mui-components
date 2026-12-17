import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GridColDef } from '@mui/x-data-grid';
import { render } from '../../../test-utils/customRenderer.js';
import { RingDataGrid } from '../../../../src/index.js';

interface Size {
    width: number;
    height: number;
}

type PrivateApiRef = {
    current: { updateDimensions: () => void; virtualizer: { store: { state: { rootSize: Size } } } };
};

const captured = vi.hoisted(
    (): {
        privateApi?: PrivateApiRef;
        hookIsFunction?: boolean;
        missingMember?: 'virtualizer' | 'updateDimensions';
        isOtherCopy?: boolean;
    } => ({}),
);

// Records the private API the empty overlay gets from the grid, and fails loudly if MUI stops exporting the hook.
// With `missingMember` set, the overlay gets the API without that member, as after a change in MUI. With `isOtherCopy`
// the hook throws, as it does when the bundler loads `/internals` as a copy of its own.
vi.mock('@mui/x-data-grid/internals', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@mui/x-data-grid/internals')>();

    captured.hookIsFunction = typeof actual.useGridPrivateApiContext === 'function';

    return {
        ...actual,
        useGridPrivateApiContext: (): PrivateApiRef => {
            if (captured.isOtherCopy) {
                throw new Error('MUI X: Could not find the Data Grid private context.');
            }

            const privateApi = actual.useGridPrivateApiContext() as unknown as PrivateApiRef;

            captured.privateApi = privateApi;

            const missing = captured.missingMember;

            return missing
                ? {
                      current: new Proxy(privateApi.current, {
                          get: (target, key): unknown => (key === missing ? undefined : Reflect.get(target, key)),
                      }),
                  }
                : privateApi;
        },
    };
});

/**
 * jsdom lays nothing out: give the grid's main element the layout size a browser would compute. `painted` is what
 * `getBoundingClientRect` returns inside a transformed ancestor, such as a popover that scales in.
 */
function measureMainAs(size: Size, painted: Size = size): void {
    const originalStyle = window.getComputedStyle;
    const originalRect = Element.prototype.getBoundingClientRect;
    const isMain = (element: Element): boolean => element.classList.contains('MuiDataGrid-main');

    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
        const style = originalStyle.call(window, element, pseudo);

        return isMain(element)
            ? new Proxy(style, {
                  get: (target, key): unknown =>
                      key === 'width' || key === 'height' ? `${size[key]}px` : Reflect.get(target, key, target),
              })
            : style;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        return isMain(this) ? ({ ...painted, top: 0, left: 0, x: 0, y: 0 } as DOMRect) : originalRect.call(this);
    });
}

describe('RingDataGrid: empty grid that resizes', () => {
    const columns: GridColDef[] = [{ field: 'title', headerName: 'Title' }];
    const renderEmptyGrid = (title: string): React.JSX.Element => (
        <RingDataGrid rows={[]} columns={columns} totalRowCount={0} placeholderLabels={{ empty: { header: title } }} />
    );

    beforeEach(() => {
        captured.privateApi = undefined;
        captured.missingMember = undefined;
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('reads the private API it relies on from the grid', async () => {
        const { findByText } = render(renderEmptyGrid('Nothing here'));

        await findByText('Nothing here');

        expect(captured.hookIsFunction).toBe(true);
        expect(typeof captured.privateApi?.current.updateDimensions).toBe('function');
        expect(captured.privateApi?.current.virtualizer.store.state.rootSize).toBeDefined();
    });

    it('recomputes the dimensions from the size measured when the overlay renders, before the browser paints', async () => {
        const { findByText, rerender } = render(renderEmptyGrid('Nothing here'));

        await findByText('Nothing here');

        const privateApi = captured.privateApi!.current;

        // The grid measured itself before it grew; the overlay renders again once it has.
        privateApi.virtualizer.store.state.rootSize = { width: 800, height: 300 };
        measureMainAs({ width: 800, height: 600 });

        const updateDimensions = vi.spyOn(privateApi, 'updateDimensions');

        rerender(renderEmptyGrid('Still nothing'));
        await findByText('Still nothing');

        expect(privateApi.virtualizer.store.state.rootSize).toEqual({ width: 800, height: 600 });
        expect(updateDimensions).toHaveBeenCalled();
    });

    it.each([
        ['leaves out a transform', { width: 800, height: 600 }, { width: 80, height: 60 }],
        ['rounds to a tenth of a pixel, as the grid does', { width: 799.953, height: 600.02 }, undefined],
    ])('stores the layout size: %s', async (_name, size, painted) => {
        const { findByText, rerender } = render(renderEmptyGrid('Nothing here'));

        await findByText('Nothing here');

        const privateApi = captured.privateApi!.current;

        privateApi.virtualizer.store.state.rootSize = { width: 800, height: 300 };
        measureMainAs(size, painted);
        rerender(renderEmptyGrid('Still nothing'));
        await findByText('Still nothing');

        expect(privateApi.virtualizer.store.state.rootSize).toEqual({ width: 800, height: 600 });
    });

    it('leaves the first measurement to the grid', async () => {
        const { findByText, rerender } = render(renderEmptyGrid('Nothing here'));

        await findByText('Nothing here');

        const privateApi = captured.privateApi!.current;

        privateApi.virtualizer.store.state.rootSize = { width: 0, height: 0 };
        measureMainAs({ width: 800, height: 600 });

        const updateDimensions = vi.spyOn(privateApi, 'updateDimensions');

        rerender(renderEmptyGrid('Still nothing'));
        await findByText('Still nothing');

        expect(privateApi.virtualizer.store.state.rootSize).toEqual({ width: 0, height: 0 });
        expect(updateDimensions).not.toHaveBeenCalled();
    });

    it('does nothing when the size it measures is the size the grid stored', async () => {
        const { findByText, rerender } = render(renderEmptyGrid('Nothing here'));

        await findByText('Nothing here');

        const privateApi = captured.privateApi!.current;

        privateApi.virtualizer.store.state.rootSize = { width: 800, height: 600 };
        measureMainAs({ width: 800, height: 600 });

        const updateDimensions = vi.spyOn(privateApi, 'updateDimensions');

        rerender(renderEmptyGrid('Still nothing'));
        await findByText('Still nothing');

        expect(updateDimensions).not.toHaveBeenCalled();
    });

    it('shows the placeholder when the grid does not hand over its private API', async () => {
        captured.isOtherCopy = true;

        try {
            const { findByText } = render(renderEmptyGrid('Nothing here'));

            expect((await findByText('Nothing here')).textContent).toBe('Nothing here');
        } finally {
            captured.isOtherCopy = false;
        }
    });

    for (const missingMember of ['virtualizer', 'updateDimensions'] as const) {
        it(`shows the placeholder when the grid's private API has no ${missingMember}`, async () => {
            captured.missingMember = missingMember;

            const { findByText, rerender } = render(renderEmptyGrid('Nothing here'));

            await findByText('Nothing here');

            // A grid that has measured itself and then changed size: the overlay would recompute its dimensions.
            captured.privateApi!.current.virtualizer.store.state.rootSize = { width: 800, height: 300 };
            measureMainAs({ width: 800, height: 600 });
            rerender(renderEmptyGrid('Still nothing'));

            expect((await findByText('Still nothing')).textContent).toBe('Still nothing');
        });
    }
});
