import React, { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, RenderResult, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material';
import { Info, Share } from 'lucide-react';
import { Detail, DetailProps, getCreatedTheme } from '../../../src/index.js';
import { DataViewProvider, useDataViewContext } from '../../../src/components/internal/DataViewContext.js';

const IMAGE = 'https://example.com/thumbnail.jpg';
const FULL_SCREEN_IMAGE = 'https://example.com/full.jpg';
const noop = (): void => undefined;

function renderDetail(props: DetailProps, wrapper?: (detail: React.JSX.Element) => React.JSX.Element): RenderResult {
    const detail = <Detail {...props} />;

    return render(<ThemeProvider theme={getCreatedTheme('light')}>{wrapper ? wrapper(detail) : detail}</ThemeProvider>);
}

describe('Detail - the main part', () => {
    describe('title', () => {
        it.each([
            { name: 'an object with a value', title: { value: 'Morning brief' } },
            { name: 'an object marked not editable', title: { value: 'Morning brief', editable: false } },
        ])('renders $name as a heading without an Edit button', ({ title }) => {
            const { getByRole, queryByRole } = renderDetail({ main: { title } });

            expect(getByRole('heading', { level: 6 }).textContent).toBe('Morning brief');
            expect(queryByRole('button', { name: 'Edit' })).toBeNull();
        });

        it('submits an edited title, in a field named after its label', async () => {
            const user = userEvent.setup();
            const onSubmit = vi.fn().mockResolvedValue(true);
            const { getByRole } = renderDetail({
                main: { title: { value: 'Morning brief', editable: true, onSubmit, label: 'Headline' } },
            });

            await user.click(getByRole('button', { name: 'Edit' }));
            const input = getByRole('textbox', { name: 'Headline' });
            await user.clear(input);
            await user.type(input, 'Evening brief{Enter}');

            expect(onSubmit).toHaveBeenCalledWith('Evening brief');
        });
    });

    describe('media and the bar under it', () => {
        it('renders no bottom icons without media', () => {
            const { queryByRole } = renderDetail({
                main: {
                    title: 'Story',
                    mediaProps: { bottomIcons: [{ icon: <Info />, tooltip: 'About', onClick: noop }] },
                },
            });

            expect(queryByRole('button', { name: 'About' })).toBeNull();
        });

        it('runs a bottom icon’s handler and names it after its tooltip, "Action" without one', async () => {
            const onShare = vi.fn();
            const { getByRole, findByRole } = renderDetail({
                main: {
                    title: 'Story',
                    mediaProps: {
                        image: IMAGE,
                        bottomIcons: [
                            { icon: <Share />, tooltip: 'Share', onClick: onShare },
                            { icon: <Info />, onClick: noop },
                        ],
                    },
                },
            });

            fireEvent.click(getByRole('button', { name: 'Share' }));

            expect(onShare).toHaveBeenCalledTimes(1);
            expect(getByRole('button', { name: 'Action' })).toBeTruthy();

            fireEvent.mouseOver(getByRole('button', { name: 'Share' }));

            expect((await findByRole('tooltip')).textContent).toBe('Share');
        });

        it('renders chips for bottom icons of the chip type, in their colour, running their handler', () => {
            const onClick = vi.fn();
            const { getByText } = renderDetail({
                main: {
                    title: 'Story',
                    mediaProps: {
                        image: IMAGE,
                        bottomIcons: [{ type: 'chip', chip: { label: 'Breaking' }, color: '#000000', onClick }],
                    },
                },
            });
            const chip = getByText('Breaking').closest('.MuiChip-root') as HTMLElement;

            fireEvent.click(chip);

            expect(onClick).toHaveBeenCalledTimes(1);
            expect(getComputedStyle(chip).backgroundColor).toBe('rgb(0, 0, 0)');
        });

        describe('mixed bottom icons', () => {
            beforeEach(() => {
                vi.spyOn(console, 'warn').mockImplementation(() => undefined);
            });

            afterEach(() => {
                vi.restoreAllMocks();
            });

            it('render only the type of the first one', () => {
                const iconFirst = renderDetail({
                    main: {
                        title: 'Story',
                        mediaProps: {
                            image: IMAGE,
                            bottomIcons: [
                                { icon: <Info />, tooltip: 'About', onClick: noop },
                                { type: 'chip', chip: { label: 'Breaking' } },
                            ],
                        },
                    },
                });

                expect(iconFirst.getByRole('button', { name: 'About' })).toBeTruthy();
                expect(iconFirst.queryByText('Breaking')).toBeNull();
                expect(iconFirst.container.querySelectorAll('[data-testid^="ring-detail-bottom-icon-"]')).toHaveLength(
                    1,
                );
                iconFirst.unmount();

                const chipFirst = renderDetail({
                    main: {
                        title: 'Story',
                        mediaProps: {
                            image: IMAGE,
                            bottomIcons: [
                                { type: 'chip', chip: { label: 'Breaking' } },
                                { icon: <Info />, tooltip: 'About', onClick: noop },
                            ],
                        },
                    },
                });

                expect(chipFirst.getByText('Breaking')).toBeTruthy();
                expect(chipFirst.queryByRole('button', { name: 'About' })).toBeNull();
            });
        });

        it('opens no preview when the thumbnail is clicked', () => {
            const { getByTestId, queryByRole } = renderDetail({
                main: { title: 'Story', mediaProps: { image: IMAGE, imageFullScreenPreview: true } },
            });

            fireEvent.click(getByTestId('ring-media-image'));

            expect(queryByRole('dialog')).toBeNull();
        });

        it.each([
            { name: 'a media source without an image', mediaProps: { slotProps: { media: { src: IMAGE } } } },
            { name: 'an image without imageFullScreenPreview', mediaProps: { image: IMAGE } },
        ])('offers no download or zoom for $name', ({ mediaProps }) => {
            const { queryByRole } = renderDetail({
                main: {
                    title: 'Story',
                    mediaProps: { ...mediaProps, imageFullScreenPreview: !('image' in mediaProps) },
                },
            });

            expect(queryByRole('button', { name: 'Download image' })).toBeNull();
            expect(queryByRole('button', { name: 'Zoom in' })).toBeNull();
        });

        it.each([
            { name: 'the full-screen image when there is one', full: FULL_SCREEN_IMAGE, expected: FULL_SCREEN_IMAGE },
            { name: 'the thumbnail otherwise', full: undefined, expected: IMAGE },
        ])('hands the download and preview handlers $name', ({ full, expected }) => {
            const handleImageDownload = vi.fn();
            const handleFullScreenPreview = vi.fn();
            const { getByRole } = renderDetail({
                main: {
                    title: 'Story',
                    mediaProps: {
                        image: IMAGE,
                        fullScreenImageUrl: full,
                        imageFullScreenPreview: true,
                        handleImageDownload,
                        handleFullScreenPreview,
                    },
                },
            });

            fireEvent.click(getByRole('button', { name: 'Download image' }));
            fireEvent.click(getByRole('button', { name: 'Zoom in' }));

            expect(handleImageDownload).toHaveBeenCalledWith(expected);
            expect(handleFullScreenPreview).toHaveBeenCalledWith(expected);
        });

        describe('the built-in LightBox', () => {
            beforeEach(() => {
                vi.stubGlobal(
                    'ResizeObserver',
                    class {
                        public observe = vi.fn();

                        public unobserve = vi.fn();

                        public disconnect = vi.fn();
                    },
                );
            });

            afterEach(() => {
                vi.unstubAllGlobals();
            });

            it('opens on Zoom with the thumbnail and closes with its close button', async () => {
                const { getByRole, getAllByRole, queryByRole } = renderDetail({
                    main: {
                        title: 'Story',
                        mediaProps: {
                            image: IMAGE,
                            fullScreenImageUrl: FULL_SCREEN_IMAGE,
                            imageFullScreenPreview: true,
                        },
                    },
                });

                fireEvent.click(getByRole('button', { name: 'Zoom in' }));

                const dialog = getByRole('dialog');
                const sources = Array.from(dialog.querySelectorAll('img')).map((image) => image.getAttribute('src'));

                expect(sources).toContain(IMAGE);
                expect(sources).not.toContain(FULL_SCREEN_IMAGE);

                fireEvent.click(getAllByRole('button', { name: 'close' })[0]);

                await waitFor(() => expect(queryByRole('dialog')).toBeNull());
            });
        });
    });

    describe('inside a DataView', () => {
        function MobileSwitch({ isMobile }: { isMobile: boolean }): null {
            const { setDataViewState } = useDataViewContext();

            useEffect(() => {
                setDataViewState((state) => ({ ...state, isMobile }));
            }, [isMobile, setDataViewState]);

            return null;
        }

        function CloseFromDataView(): React.JSX.Element {
            const { dataViewState } = useDataViewContext();

            return (
                <button type="button" onClick={(): void => dataViewState.onDetailClose?.()}>
                    DataView close
                </button>
            );
        }

        it('hands its onCloseClick to the DataView', () => {
            const onCloseClick = vi.fn();
            const { getByRole } = renderDetail({ main: { title: 'Story', onCloseClick } }, (detail) => (
                <DataViewProvider>
                    {detail}
                    <CloseFromDataView />
                </DataViewProvider>
            ));

            fireEvent.click(getByRole('button', { name: 'DataView close' }));

            expect(onCloseClick).toHaveBeenCalledTimes(1);
        });

        it('leaves the Close button to the DataView on a narrow screen', () => {
            const main = { title: 'Story', onCloseClick: vi.fn() };
            const { queryByRole, rerender } = renderDetail({ main }, (detail) => (
                <DataViewProvider>
                    {detail}
                    <MobileSwitch isMobile={false} />
                </DataViewProvider>
            ));

            expect(queryByRole('button', { name: 'Close' })).not.toBeNull();

            rerender(
                <ThemeProvider theme={getCreatedTheme('light')}>
                    <DataViewProvider>
                        <Detail main={main} />
                        <MobileSwitch isMobile={true} />
                    </DataViewProvider>
                </ThemeProvider>,
            );

            expect(queryByRole('button', { name: 'Close' })).toBeNull();
        });
    });

    describe('test ids', () => {
        it('hang the Close button off the main part’s suffix and the media buttons off the media’s', () => {
            const { getByTestId, getByRole } = renderDetail({
                main: {
                    title: 'Story',
                    onCloseClick: vi.fn(),
                    dataTestIdSuffix: 'main',
                    mediaProps: {
                        image: IMAGE,
                        imageFullScreenPreview: true,
                        dataTestIdSuffix: 'media',
                        bottomIcons: [{ icon: <Info />, tooltip: 'About', onClick: noop }],
                    },
                },
            });

            expect(getByTestId('ring-detail-main-close')).toBe(getByRole('button', { name: 'Close' }));
            expect(getByTestId('ring-detail-media-bottom-icon-0')).toBe(getByRole('button', { name: 'About' }));
            expect(getByTestId('ring-detail-media-download-image')).toBe(
                getByRole('button', { name: 'Download image' }),
            );
            expect(getByTestId('ring-detail-media-zoom-in-image')).toBe(getByRole('button', { name: 'Zoom in' }));
        });
    });
});
