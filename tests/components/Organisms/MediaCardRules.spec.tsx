import { alpha, useTheme, type Theme } from '@mui/material/styles';
import { fireEvent, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MediaCard } from '../../../src/components/Organisms/MediaCard/MediaCard.js';
import { renderWithTheme, WithRingThemeHOC } from '../../test-utils/theme.js';

const card = (container: HTMLElement, id = 'ring-mediacard'): HTMLElement =>
    container.querySelector(`[data-testid="${id}"]`) as HTMLElement;

const chips = (container: HTMLElement): HTMLElement[] => [...container.querySelectorAll<HTMLElement>('.MuiChip-root')];

/** Renders nothing; hands the theme the cards are rendered with to the test. */
function ThemeProbe({ onTheme }: { onTheme: (theme: Theme) => void }): null {
    onTheme(useTheme());

    return null;
}

describe('MediaCard rules', () => {
    describe('the card', () => {
        it('is an outlined card with rounded corners unless told otherwise', () => {
            const { container, rerender } = renderWithTheme(<MediaCard />);

            expect(card(container).className).toContain('MuiPaper-outlined');
            expect(card(container).className).toContain('MuiPaper-rounded');

            rerender(WithRingThemeHOC(<MediaCard variant="elevation" square={true} />));

            expect(card(container).className).toContain('MuiPaper-elevation');
            expect(card(container).className).not.toContain('MuiPaper-outlined');
            expect(card(container).className).not.toContain('MuiPaper-rounded');
        });

        it('passes slotProps.card to the card and lets its own props win', () => {
            const onMouseEnter = vi.fn();
            const { container } = renderWithTheme(
                <MediaCard
                    className="own"
                    tabIndex={0}
                    slotProps={{
                        card: {
                            id: 'photo',
                            className: 'slot',
                            onMouseEnter,
                            // The slot's type leaves these out; a caller without types can still pass them.
                            ...({ variant: 'elevation', tabIndex: 5 } as object),
                        },
                    }}
                />,
            );
            const root = card(container);

            fireEvent.mouseEnter(root);

            expect(root.id).toBe('photo');
            expect(onMouseEnter).toHaveBeenCalledTimes(1);
            expect(root.className).toMatch(/\bslot own\b/);
            expect(root.className).toContain('MuiPaper-outlined');
            expect(root.getAttribute('tabindex')).toBe('0');
        });

        it('layers sx over slotProps.card.sx over its own styles, each as an object or an array', () => {
            const { container, rerender } = renderWithTheme(
                <MediaCard slotProps={{ card: { sx: { marginTop: '1px', marginBottom: '1px' } } }} />,
            );
            const style = (): CSSStyleDeclaration => getComputedStyle(card(container));

            expect(style().display).toBe('flex');
            expect(style().flexDirection).toBe('column');
            expect(style().marginTop).toBe('1px');

            rerender(
                WithRingThemeHOC(
                    <MediaCard
                        slotProps={{ card: { sx: { display: 'grid', marginTop: '1px', marginBottom: '1px' } } }}
                        sx={{ marginTop: '2px' }}
                    />,
                ),
            );

            expect(style().display).toBe('grid');
            expect(style().marginTop).toBe('2px');
            expect(style().marginBottom).toBe('1px');

            rerender(
                WithRingThemeHOC(
                    <MediaCard
                        slotProps={{ card: { sx: [{ marginTop: '3px' }, { marginBottom: '4px' }] } }}
                        sx={[{ marginLeft: '5px' }, { marginTop: '6px' }]}
                    />,
                ),
            );

            expect(style().marginTop).toBe('6px');
            expect(style().marginBottom).toBe('4px');
            expect(style().marginLeft).toBe('5px');
        });

        it('names its parts after an overridden root id', () => {
            const { container, getByRole } = renderWithTheme(
                <MediaCard
                    dataTestId="photo-7"
                    actions={[{ label: 'Download' }]}
                    slots={{ footer: <span>Footer</span> }}
                    slotProps={{ checkbox: {} }}
                />,
            );

            expect(card(container, 'photo-7')).not.toBeNull();
            expect(getByRole('checkbox').getAttribute('data-testid')).toBe('photo-7-checkbox');
            expect(getByRole('button', { name: 'More actions' }).getAttribute('data-testid')).toBe('photo-7-actions');
            expect(card(container, 'photo-7-footer').textContent).toBe('Footer');
            expect(card(container, 'photo-7-placeholder-icon')).not.toBeNull();

            fireEvent.click(getByRole('button', { name: 'More actions' }));

            expect(document.querySelector('[data-testid="photo-7-menu"]')).not.toBeNull();
        });

        it('shows a pointer only when hoverable', () => {
            const { container, rerender } = renderWithTheme(<MediaCard />);

            expect(getComputedStyle(card(container)).cursor).not.toBe('pointer');

            rerender(WithRingThemeHOC(<MediaCard hoverable={true} />));

            expect(getComputedStyle(card(container)).cursor).toBe('pointer');
            expect(getComputedStyle(card(container)).position).toBe('relative');
        });

        it('tints an active card with the primary colour at the selected opacity', () => {
            let theme: Theme | undefined;
            const { container, rerender } = renderWithTheme(
                <>
                    <ThemeProbe onTheme={(current): void => void (theme = current)} />
                    <MediaCard />
                </>,
            );
            const resting = getComputedStyle(card(container)).backgroundColor;

            rerender(WithRingThemeHOC(<MediaCard active={true} />));

            if (!theme) {
                throw new Error('The theme was not captured');
            }

            const tint = document.createElement('div');

            tint.style.backgroundColor = alpha(theme.palette.primary.main, theme.palette.action.selectedOpacity);

            expect(getComputedStyle(card(container)).backgroundColor).toBe(tint.style.backgroundColor);
            expect(getComputedStyle(card(container)).backgroundColor).not.toBe(resting);
        });
    });

    describe('status labels', () => {
        it('renders none for an empty list', () => {
            const { container } = renderWithTheme(<MediaCard statusLabels={[]} />);

            expect(chips(container)).toHaveLength(0);
            expect(container.querySelector('.MuiStack-root')).toBeNull();
        });

        it('renders each label as a small tag, red by default and grey for primary, secondary and default', () => {
            const { container } = renderWithTheme(
                <MediaCard
                    statusLabels={[
                        { label: 'Deleted' },
                        { label: 'Primary', color: 'primary' },
                        { label: 'Secondary', color: 'secondary' },
                        { label: 'Default', color: 'default' },
                        { label: 'Done', color: 'success', icon: <svg data-testid="done-icon" /> },
                    ]}
                />,
            );
            const labels = chips(container);
            const colour = (chip: HTMLElement): string | undefined =>
                [...chip.classList].find((name) => name.startsWith('MuiChip-color'));

            expect(labels.map((chip) => chip.textContent)).toEqual([
                'Deleted',
                'Primary',
                'Secondary',
                'Default',
                'Done',
            ]);
            expect(labels.map(colour)).toEqual([
                'MuiChip-colorError',
                'MuiChip-colorStone',
                'MuiChip-colorStone',
                'MuiChip-colorStone',
                'MuiChip-colorSuccess',
            ]);

            for (const chip of labels) {
                expect(chip.className).toContain('MuiChip-tag');
                expect(chip.className).toContain('MuiChip-sizeSmall');
            }

            expect(within(labels[4]).getByTestId('done-icon')).toBeTruthy();
        });

        it('gives a label its text as a native title, or its tip in a tooltip with an arrow', async () => {
            const user = userEvent.setup();
            const { container, findByRole } = renderWithTheme(
                <MediaCard statusLabels={[{ label: 'Deleted' }, { label: 'Locked', tip: 'Locked by the editor' }]} />,
            );
            const [deleted, locked] = chips(container);

            expect(deleted.getAttribute('title')).toBe('Deleted');
            expect(locked.hasAttribute('title')).toBe(false);

            await user.hover(locked);

            const tooltip = await findByRole('tooltip');

            expect(tooltip.textContent).toBe('Locked by the editor');
            expect(tooltip.querySelector('.MuiTooltip-arrow')).not.toBeNull();
        });

        it('parks a label shown on hover behind the edge of the frame, and takes sx last', () => {
            const { container } = renderWithTheme(
                <MediaCard
                    statusLabels={[
                        { label: 'Always' },
                        { label: 'On hover', showOnHover: true },
                        { label: 'Moved', showOnHover: true, sx: { transform: 'none', maxWidth: '80%' } },
                    ]}
                />,
            );
            const [always, onHover, moved] = chips(container).map((chip) => getComputedStyle(chip));

            expect(always.transform).toBe('');
            expect(always.maxWidth).toBe('40%');
            expect(onHover.transform).toBe('translateX(-100%)');
            expect(moved.transform).toBe('none');
            expect(moved.maxWidth).toBe('80%');
        });
    });

    describe('the checkbox', () => {
        it('is rendered only when slotProps.checkbox is given', () => {
            const { queryByRole, rerender } = renderWithTheme(<MediaCard />);

            expect(queryByRole('checkbox')).toBeNull();

            rerender(WithRingThemeHOC(<MediaCard slotProps={{ checkbox: undefined }} />));

            expect(queryByRole('checkbox')).toBeNull();

            rerender(WithRingThemeHOC(<MediaCard slotProps={{ checkbox: {} }} />));

            expect(queryByRole('checkbox')).not.toBeNull();
        });

        it('takes the overlay colour, its test id from the card and the props it is given', () => {
            const { getByRole, rerender } = renderWithTheme(
                <MediaCard dataTestIdSuffix="photo" slotProps={{ checkbox: { checked: true, disabled: true } }} />,
            );
            const checkbox = (): HTMLInputElement => getByRole('checkbox') as HTMLInputElement;

            expect(checkbox().getAttribute('data-testid')).toBe('ring-mediacard-photo-checkbox');
            expect(checkbox().checked).toBe(true);
            expect(checkbox().disabled).toBe(true);
            expect(checkbox().parentElement?.className).toContain('MuiCheckbox-colorOverlay');

            rerender(
                WithRingThemeHOC(
                    <MediaCard
                        slotProps={{
                            checkbox: {
                                checked: false,
                                slotProps: { input: { 'data-testid': 'pick', 'aria-label': 'Select' } as object },
                            },
                        }}
                    />,
                ),
            );

            expect(checkbox().getAttribute('data-testid')).toBe('pick');
            expect(checkbox().getAttribute('aria-label')).toBe('Select');
            expect(checkbox().checked).toBe(false);
        });

        it('hands its click event to slotProps.checkbox.onClick, which can keep it from the card', () => {
            const onCardClick = vi.fn();
            const onCheckboxClick = vi.fn((event: React.MouseEvent) => event.stopPropagation());
            const { getByRole, container } = renderWithTheme(
                <MediaCard
                    onClick={onCardClick}
                    slotProps={{ checkbox: { checked: false, onClick: onCheckboxClick } }}
                />,
            );

            fireEvent.click(getByRole('checkbox'));

            expect(onCheckboxClick).toHaveBeenCalledTimes(1);
            expect(onCardClick).not.toHaveBeenCalled();

            fireEvent.click(card(container));

            expect(onCardClick).toHaveBeenCalledTimes(1);
        });

        it('sits in the top right corner, hidden until hover when asked, and takes sx last', () => {
            const { container, rerender } = renderWithTheme(<MediaCard slotProps={{ checkbox: {} }} />);
            // Not by role: a hidden checkbox has none.
            const style = (): CSSStyleDeclaration =>
                getComputedStyle(container.querySelector('input[type="checkbox"]')?.parentElement as Element);

            expect(style().position).toBe('absolute');
            expect(style().top).toBe('0px');
            expect(style().right).toBe('0px');
            expect(style().display).toBe('inline-flex');

            rerender(WithRingThemeHOC(<MediaCard slotProps={{ checkbox: { showOnHover: true } }} />));

            expect(style().display).toBe('none');

            rerender(
                WithRingThemeHOC(
                    <MediaCard slotProps={{ checkbox: { showOnHover: true, sx: { display: 'block' } } }} />,
                ),
            );

            expect(style().display).toBe('block');
        });
    });

    describe('the media', () => {
        it('prefers the mediaCard slot to slotProps.cardMedia, and that to image', () => {
            const { container, queryByTestId, rerender } = renderWithTheme(
                <MediaCard
                    image="photo.jpg"
                    slots={{ mediaCard: <div data-testid="custom-media" /> }}
                    slotProps={{ cardMedia: { alt: 'From the slot props' } }}
                />,
            );

            expect(queryByTestId('custom-media')).not.toBeNull();
            expect(container.querySelector('img')).toBeNull();

            rerender(
                WithRingThemeHOC(
                    <MediaCard image="photo.jpg" title="Island" slotProps={{ cardMedia: { className: 'media' } }} />,
                ),
            );

            const image = container.querySelector('img') as HTMLImageElement;

            expect(image.getAttribute('src')).toBe('photo.jpg');
            expect(image.getAttribute('alt')).toBe('Island');
            expect(image.getAttribute('draggable')).toBe('false');
            expect(image.classList.contains('media')).toBe(true);
            expect(container.querySelector('.MuiSkeleton-root')).toBeNull();

            rerender(
                WithRingThemeHOC(
                    <MediaCard
                        image="photo.jpg"
                        title="Island"
                        slotProps={{ cardMedia: { alt: 'A beach', src: 'other.jpg' } }}
                    />,
                ),
            );

            expect(container.querySelector('img')?.getAttribute('alt')).toBe('A beach');
            expect(container.querySelector('img')?.getAttribute('src')).toBe('other.jpg');
        });

        it('covers an image with a skeleton until it loads', () => {
            const { container } = renderWithTheme(<MediaCard image="photo.jpg" title="Island" />);
            const image = container.querySelector('img') as HTMLImageElement;

            expect(container.querySelector('.MuiSkeleton-root')).not.toBeNull();
            expect(getComputedStyle(image).opacity).toBe('0');
            expect(image.getAttribute('alt')).toBe('Island');
            expect(image.getAttribute('loading')).toBe('lazy');
            expect(image.getAttribute('draggable')).toBe('false');

            fireEvent.load(image);

            expect(container.querySelector('.MuiSkeleton-root')).toBeNull();
            expect(getComputedStyle(image).opacity).toBe('1');
        });

        it('gives an image without a title an empty alt', () => {
            const { container } = renderWithTheme(<MediaCard image="photo.jpg" />);

            expect(container.querySelector('img')?.getAttribute('alt')).toBe('');
        });

        it('replaces an image that fails to load with the image-off placeholder', () => {
            const { container } = renderWithTheme(<MediaCard image="missing.jpg" dataTestIdSuffix="photo" />);

            fireEvent.error(container.querySelector('img') as HTMLImageElement);

            expect(container.querySelector('img')).toBeNull();
            expect(container.querySelector('.MuiSkeleton-root')).toBeNull();
            expect(
                card(container, 'ring-mediacard-photo-placeholder-icon').querySelector('svg.lucide-image-off'),
            ).not.toBeNull();
        });

        it('starts loading again when the image changes', () => {
            const { container, rerender } = renderWithTheme(<MediaCard image="first.jpg" />);

            fireEvent.load(container.querySelector('img') as HTMLImageElement);
            rerender(WithRingThemeHOC(<MediaCard image="second.jpg" />));

            expect(container.querySelector('.MuiSkeleton-root')).not.toBeNull();
            expect(getComputedStyle(container.querySelector('img') as HTMLImageElement).opacity).toBe('0');

            fireEvent.error(container.querySelector('img') as HTMLImageElement);
            rerender(WithRingThemeHOC(<MediaCard image="third.jpg" />));

            expect(container.querySelector('img')?.getAttribute('src')).toBe('third.jpg');
            expect(container.querySelector('.MuiSkeleton-root')).not.toBeNull();
        });

        it('shows an image that is already complete when the card mounts', () => {
            const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);

            try {
                const { container } = renderWithTheme(<MediaCard image="cached.jpg" />);

                expect(container.querySelector('.MuiSkeleton-root')).toBeNull();
                expect(getComputedStyle(container.querySelector('img') as HTMLImageElement).opacity).toBe('1');
            } finally {
                complete.mockRestore();
            }
        });
    });

    describe('the text', () => {
        it('renders the title as body text and each field as a caption row, with the props of the field', () => {
            const { container, getByText, rerender } = renderWithTheme(
                <MediaCard title="Island" fields={[{ value: 'Author' }, { value: 'Agency', className: 'agency' }]} />,
            );

            expect(getByText('Island').className).toContain('MuiTypography-body2');
            expect(getByText('Island').className).toContain('MuiTypography-gutterBottom');
            expect(getByText('Author').className).toContain('MuiTypography-caption');
            expect(getComputedStyle(getByText('Author')).display).toBe('block');
            expect(getByText('Agency').classList.contains('agency')).toBe(true);

            rerender(WithRingThemeHOC(<MediaCard fields={[{ value: 'Author' }]} />));

            expect(container.querySelector('.MuiTypography-body2')).toBeNull();
        });

        it('keeps the title and the fields on one line, cut off with an ellipsis', () => {
            const { getByText } = renderWithTheme(<MediaCard title="Island" fields={[{ value: 'Author' }]} />);

            for (const text of ['Island', 'Author']) {
                const style = getComputedStyle(getByText(text));

                expect(style.whiteSpace, text).toBe('nowrap');
                expect(style.textOverflow, text).toBe('ellipsis');
                expect(style.overflow, text).toBe('hidden');
            }
        });

        it.each([
            { titleTooltip: undefined, shown: 'Island' },
            { titleTooltip: 'A small island', shown: 'A small island' },
        ])('shows the title tooltip on demand, with the content "$shown"', async ({ titleTooltip, shown }) => {
            const user = userEvent.setup();
            const { container, findByRole } = renderWithTheme(
                <MediaCard title="Island" alwaysShowTitleTooltip={true} titleTooltip={titleTooltip} />,
            );

            await user.hover(within(card(container)).getByText('Island'));

            expect((await findByRole('tooltip')).textContent).toBe(shown);
        });
    });

    describe('the actions', () => {
        it('renders no actions button for an empty list', () => {
            const { queryByRole } = renderWithTheme(<MediaCard actions={[]} />);

            expect(queryByRole('button')).toBeNull();
        });

        it('opens the menu from the actions button without running the card onClick', async () => {
            const user = userEvent.setup();
            const onCardClick = vi.fn();
            const onDownload = vi.fn();
            const { getByRole, findByRole, container } = renderWithTheme(
                <MediaCard onClick={onCardClick} actions={[{ label: 'Download', onClick: onDownload }]} />,
            );

            await user.click(getByRole('button', { name: 'More actions' }));
            await user.click(await findByRole('menuitem', { name: 'Download' }));

            expect(onDownload).toHaveBeenCalledTimes(1);
            expect(onCardClick).not.toHaveBeenCalled();

            fireEvent.click(card(container));

            expect(onCardClick).toHaveBeenCalledTimes(1);
        });
    });

    describe('the footer', () => {
        it('is rendered only for the footer slot, with the props and sx of slotProps.footer on top', () => {
            const { container, rerender } = renderWithTheme(<MediaCard />);

            expect(container.querySelector('.MuiCardActions-root')).toBeNull();

            rerender(WithRingThemeHOC(<MediaCard slots={{ footer: <span>Used twice</span> }} />));

            const footer = (): HTMLElement => card(container, 'ring-mediacard-footer');

            expect(footer().textContent).toBe('Used twice');
            expect(getComputedStyle(footer()).height).toBe('32px');
            expect(getComputedStyle(footer()).marginTop).toBe('auto');
            expect(getComputedStyle(footer()).padding).toBe('8px');

            rerender(
                WithRingThemeHOC(
                    <MediaCard
                        slots={{ footer: <span>Used twice</span> }}
                        slotProps={{ footer: { className: 'usage', sx: { height: '40px' } } }}
                    />,
                ),
            );

            expect(footer().classList.contains('usage')).toBe(true);
            expect(getComputedStyle(footer()).height).toBe('40px');
            expect(getComputedStyle(footer()).padding).toBe('8px');
        });
    });
});
