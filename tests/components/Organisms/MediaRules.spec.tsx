import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Archive } from 'lucide-react';
import { Media, MediaProps } from '../../../src/index.js';
import { WithRingThemeHOC, renderWithTheme } from '../../test-utils/theme.js';

const IMAGE = 'https://example.invalid/photo.jpg';

// The CSS of one element: its own class rules, so other tests' styles in the shared sheet do not count.
const cssOf = (element: Element): string => {
    const className = Array.from(element.classList).find((name) => name.startsWith('css-')) ?? '';
    const css = document.head.textContent ?? '';

    return css
        .split('}')
        .filter((rule) => rule.includes(`.${className}`))
        .join('}');
};

describe('Media - rules', () => {
    global.ResizeObserver = class ResizeObserver {
        public observe = vi.fn();

        public unobserve = vi.fn();

        public disconnect = vi.fn();
    };

    describe('test ids', () => {
        it('names the image, the actions, their menu and items, the preview and the caption fields after the suffix', async () => {
            const { getByTestId, getByRole } = renderWithTheme(
                <Media
                    image={IMAGE}
                    title="Photo"
                    dataTestIdSuffix="Hero"
                    actions={[{ label: 'Edit' }, { label: 'Archive' }]}
                    onTitleSubmit={vi.fn()}
                    onDescriptionSubmit={vi.fn()}
                />,
            );

            expect(getByTestId('ring-media-hero-image').tagName).toBe('IMG');
            expect(getByTestId('ring-editabletext-hero-title')).toBeTruthy();
            expect(getByTestId('ring-editabletext-hero-description')).toBeTruthy();

            fireEvent.click(getByTestId('ring-media-hero-actions'));

            expect(getByTestId('ring-media-hero-menu')).toBeTruthy();
            expect(getByTestId('ring-media-hero-menu-item-1').textContent?.trim()).toBe('Archive');

            fireEvent.keyDown(getByRole('menu'), { key: 'Escape' });
            fireEvent.click(getByTestId('ring-media-hero-image'));

            await waitFor(() => expect(getByTestId('ring-lightbox-hero')).toBeTruthy());
        });
    });

    it('puts slotProps.card on the root and merges its sx and className with the Media’s own', () => {
        const onMouseEnter = vi.fn();
        const { getByTestId } = renderWithTheme(
            <Media
                title="Photo"
                className="own-media"
                sx={{ marginTop: '7px' }}
                slotProps={{
                    card: {
                        onMouseEnter,
                        'aria-label': 'Card',
                        className: 'own-card',
                        sx: { marginBottom: '5px' },
                        ...({ 'data-kind': 'photo' } as object),
                    },
                }}
            />,
        );
        const root = getByTestId('ring-media');

        fireEvent.mouseEnter(root);

        expect(onMouseEnter).toHaveBeenCalledTimes(1);
        expect(root.getAttribute('aria-label')).toBe('Card');
        expect(root.getAttribute('data-kind')).toBe('photo');
        expect(Array.from(root.classList)).toEqual(expect.arrayContaining(['own-media', 'own-card']));
        expect(getComputedStyle(root).marginTop).toBe('7px');
        expect(getComputedStyle(root).marginBottom).toBe('5px');
    });

    describe('overlays', () => {
        it('shows no type line without type', () => {
            const { container } = renderWithTheme(<Media title="Photo" image={IMAGE} />);

            expect(container.querySelector('.MuiTypography-overline')).toBeNull();
        });

        it('colours status labels: error by default, grey for primary, secondary and default, others as given', () => {
            const { getByText } = renderWithTheme(
                <Media
                    title="Photo"
                    statusLabels={[
                        { label: 'No colour' },
                        { label: 'Secondary', color: 'secondary' },
                        { label: 'Default', color: 'default' },
                        { label: 'Success', color: 'success' },
                    ]}
                />,
            );
            const chip = (label: string): HTMLElement => getByText(label).closest('.MuiChip-root') as HTMLElement;

            expect(chip('No colour').classList).toContain('MuiChip-colorError');
            expect(chip('Secondary').classList).toContain('MuiChip-colorStone');
            expect(chip('Default').classList).toContain('MuiChip-colorStone');
            expect(chip('Success').classList).toContain('MuiChip-colorSuccess');
        });

        it('has no actions button without actions', () => {
            const { queryByTestId, queryByRole } = renderWithTheme(<Media title="Photo" image={IMAGE} />);

            expect(queryByTestId('ring-media-actions')).toBeNull();
            expect(queryByRole('button', { name: 'More actions' })).toBeNull();
        });

        it('lists the actions in order, runs the picked one and closes the menu; a disabled one runs nothing', async () => {
            const onEdit = vi.fn();
            const onLock = vi.fn();
            const { getByRole, queryByRole } = renderWithTheme(
                <Media
                    title="Photo"
                    image={IMAGE}
                    actions={[
                        { label: 'Edit', onClick: onEdit, icon: <Archive /> },
                        { label: 'Lock', onClick: onLock, disabled: true, disabledReason: 'Locked by the desk' },
                    ]}
                />,
            );

            fireEvent.click(getByRole('button', { name: 'More actions' }));

            expect(
                Array.from(getByRole('menu').querySelectorAll('[role="menuitem"]')).map((item) =>
                    item.textContent?.trim(),
                ),
            ).toEqual(['Edit', 'Lock']);

            fireEvent.click(getByRole('menuitem', { name: 'Lock' }));

            expect(onLock).not.toHaveBeenCalled();
            expect(getByRole('menu')).toBeTruthy();

            fireEvent.click(getByRole('menuitem', { name: 'Edit' }));

            expect(onEdit).toHaveBeenCalledTimes(1);
            await waitFor(() => expect(queryByRole('menu')).toBeNull());
        });

        it('shows nothing for an empty bottomTooltips list, and a tooltip button’s title on hover', async () => {
            const empty = renderWithTheme(<Media title="Photo" image={IMAGE} bottomTooltips={[]} />);

            expect(
                empty
                    .queryAllByRole('button')
                    .filter((button) => button.getAttribute('aria-label') !== 'Open full-screen preview'),
            ).toEqual([]);
            empty.unmount();

            const { getByRole, findByRole } = renderWithTheme(
                <Media title="Photo" image={IMAGE} bottomTooltips={[{ title: 'Has sound', icon: <Archive /> }]} />,
            );

            fireEvent.mouseOver(getByRole('button', { name: 'Has sound' }));

            expect((await findByRole('tooltip')).textContent).toBe('Has sound');
        });
    });

    it('takes the keyboard from More actions to the image and then to the caption fields', async () => {
        const user = userEvent.setup();
        const { getByRole, getByTestId } = renderWithTheme(
            <Media
                title="Photo"
                description="Taken at noon"
                image={IMAGE}
                actions={[{ label: 'Edit' }]}
                onTitleSubmit={vi.fn()}
                onDescriptionSubmit={vi.fn()}
            />,
        );

        await user.tab();
        expect(document.activeElement).toBe(getByRole('button', { name: 'More actions' }));

        await user.tab();
        expect(document.activeElement).toBe(getByTestId('ring-media-image'));

        await user.tab();
        expect(getByTestId('ring-editabletext-title').contains(document.activeElement)).toBe(true);

        await user.tab();
        expect(getByTestId('ring-editabletext-description').contains(document.activeElement)).toBe(true);
    });

    describe('placeholders', () => {
        it.each([
            ['a video', 'video', 'lucide-film'],
            ['an audio', 'audio', 'lucide-file-music'],
        ])('shows the icon of %s without a source', (label, component, iconClass) => {
            const { getByTestId } = renderWithTheme(
                <Media title="Clip" slotProps={{ media: { component: component as 'video' | 'audio' } }} />,
            );

            expect(getByTestId('ring-media-icon-placeholder').querySelector(`.${iconClass}`)).not.toBeNull();
        });

        it('shows the image again once a failed image is replaced', () => {
            const { getByTestId, queryByTestId, rerender } = renderWithTheme(<Media title="Photo" image={IMAGE} />);

            fireEvent.error(getByTestId('ring-media-image'));

            expect(queryByTestId('ring-media-image')).toBeNull();

            rerender(WithRingThemeHOC(<Media title="Photo" image="https://example.invalid/other.jpg" />));

            expect(getByTestId('ring-media-image').getAttribute('src')).toBe('https://example.invalid/other.jpg');
        });
    });

    describe('preview', () => {
        it('shows the image in the preview and closes on Escape and on its close button', async () => {
            const { getByTestId, queryByTestId, getByRole } = renderWithTheme(<Media title="Photo" image={IMAGE} />);

            fireEvent.click(getByTestId('ring-media-image'));
            await waitFor(() => expect(getByTestId('ring-lightbox')).toBeTruthy());

            expect(
                Array.from(getByTestId('ring-lightbox').querySelectorAll('img')).map((img) => img.getAttribute('src')),
            ).toContain(IMAGE);

            fireEvent.keyDown(getByTestId('ring-lightbox'), { key: 'Escape' });
            await waitFor(() => expect(queryByTestId('ring-lightbox')).toBeNull());

            fireEvent.click(getByTestId('ring-media-image'));
            await waitFor(() => expect(getByTestId('ring-lightbox')).toBeTruthy());

            act(() => {
                fireEvent.click(getByRole('button', { name: /close/i }));
            });
            await waitFor(() => expect(queryByTestId('ring-lightbox')).toBeNull());
        });
    });

    describe('audio and cursor', () => {
        it('gives an audio card and player the fill of slotProps.media.sx, transparent by default', () => {
            const audio = (props: Partial<MediaProps> = {}): MediaProps => ({
                title: 'Audio',
                ...props,
            });
            const filled = renderWithTheme(
                <Media
                    {...audio({
                        slotProps: {
                            media: {
                                component: 'audio',
                                src: 'https://example.invalid/a.mp3',
                                sx: { backgroundColor: 'rgb(1, 2, 3)' },
                            },
                        },
                    })}
                />,
            );

            expect(cssOf(filled.getByTestId('ring-media'))).toContain('background-color:rgb(1, 2, 3)');
            filled.unmount();

            const plain = renderWithTheme(
                <Media
                    {...audio({ slotProps: { media: { component: 'audio', src: 'https://example.invalid/a.mp3' } } })}
                />,
            );

            expect(cssOf(plain.getByTestId('ring-media'))).toContain('background-color:transparent');
            expect(cssOf(plain.container.querySelector('figure') as HTMLElement)).toContain(
                'background-color:transparent',
            );
        });

        it('leaves the audio controls on the theme’s mode under a fill that is mostly see-through', () => {
            const { container } = renderWithTheme(
                <Media
                    title="Audio"
                    slotProps={{
                        media: {
                            component: 'audio',
                            src: 'https://example.invalid/a.mp3',
                            sx: { backgroundColor: 'rgba(0, 0, 0, 0.3)' },
                        },
                    }}
                />,
            );

            expect(cssOf(container.querySelector('audio') as HTMLAudioElement)).toContain('color-scheme:light');
        });

        it('shows a pointer over an image with a preview and the default cursor without one', () => {
            const withPreview = renderWithTheme(<Media title="Photo" image={IMAGE} />);

            expect(cssOf(withPreview.getByTestId('ring-media-image'))).toContain('cursor:pointer');
            withPreview.unmount();

            const without = renderWithTheme(<Media title="Photo" image={IMAGE} disableFullScreenPreview={true} />);

            expect(cssOf(without.getByTestId('ring-media-image'))).toContain('cursor:auto');
        });
    });

    it('renders a caption only when there is something to show or to edit', () => {
        const empty = renderWithTheme(<Media image={IMAGE} />);

        expect(empty.container.querySelector('figcaption')).toBeNull();
        empty.unmount();

        const editable = renderWithTheme(<Media image={IMAGE} onTitleSubmit={vi.fn()} />);

        expect(editable.container.querySelector('figcaption')).not.toBeNull();
    });
});
