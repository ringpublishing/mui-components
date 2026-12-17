import { ButtonProps, useTheme, type Palette } from '@mui/material';
import { useLayoutEffect } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Placeholder, PlaceholderVariant } from '../../../src/components/Molecules/Placeholder/Placeholder.js';
import { defaultLabels } from '../../../src/components/Molecules/Placeholder/defaultLabels.js';
import { CommonLanguages } from '../../../src/helpers/commonTypes.js';
import { ThemeConfig } from '../../../src/theme/theme.js';

// The browser writes `rgba(…, 1)` as `rgb(…)`; compare colours the way it reports them.
const asComputed = (color: string): string => {
    const probe = document.createElement('div');

    probe.style.color = color;

    return probe.style.color;
};

describe('Component: Placeholder', () => {
    it.each([
        {
            variant: PlaceholderVariant.ERROR,
            labels: defaultLabels.error.enUS,
        },
        {
            variant: PlaceholderVariant.ERROR_LIST,
            labels: defaultLabels.error_list.enUS,
        },
        {
            variant: PlaceholderVariant.NOT_FOUND,
            labels: defaultLabels.not_found.enUS,
        },
        {
            variant: PlaceholderVariant.EMPTY,
            labels: defaultLabels.empty.enUS,
        },
        {
            variant: PlaceholderVariant.EMPTY_BOX,
            labels: defaultLabels.empty_box.enUS,
        },
    ])('should render default labels and data-testid for $variant variant', ({ variant, labels }) => {
        const { getByTestId, getByText } = render(
            <ThemeConfig mode="light">
                <Placeholder variant={variant} />
            </ThemeConfig>,
        );

        expect(getByTestId(`ring-placeholder-${variant}`)).toBeDefined();

        if (labels.header) {
            expect(getByText(labels.header)).toBeDefined();
        }

        if (labels.description) {
            expect(getByText(labels.description)).toBeDefined();
        }
    });

    it('should render labels for selected variant and language from defaults', () => {
        const { getByText } = render(
            <ThemeConfig mode="light" language={CommonLanguages.plPL}>
                <Placeholder variant={PlaceholderVariant.NOT_FOUND} />
            </ThemeConfig>,
        );

        expect(getByText(defaultLabels.not_found.plPL?.header ?? '')).toBeDefined();
        expect(getByText(defaultLabels.not_found.plPL?.description ?? '')).toBeDefined();
    });

    it('should prefer custom labels over default labels', () => {
        const labels = {
            header: 'Nie udało się pobrać listy',
            description: 'Odśwież stronę i spróbuj ponownie.',
            footer: 'Błąd 4009',
        };

        const { getByText, queryByText } = render(
            <ThemeConfig mode="light">
                <Placeholder variant={PlaceholderVariant.ERROR_LIST} labels={labels} />
            </ThemeConfig>,
        );

        expect(getByText(labels.header)).toBeDefined();
        expect(getByText(labels.description)).toBeDefined();
        expect(getByText(labels.footer)).toBeDefined();
        expect(queryByText(defaultLabels.error_list.enUS.header ?? '')).toBeNull();
    });

    it('should update labels and data-testid when variant changes dynamically', () => {
        const { rerender, getByTestId, getByText, queryByText } = render(
            <ThemeConfig mode="light">
                <Placeholder variant={PlaceholderVariant.EMPTY} />
            </ThemeConfig>,
        );

        expect(getByTestId('ring-placeholder-empty')).toBeDefined();
        expect(getByText(defaultLabels.empty.enUS.description ?? '')).toBeDefined();

        rerender(
            <ThemeConfig mode="light">
                <Placeholder variant={PlaceholderVariant.NOT_FOUND} />
            </ThemeConfig>,
        );

        expect(getByTestId('ring-placeholder-not_found')).toBeDefined();
        expect(getByText(defaultLabels.not_found.enUS.header ?? '')).toBeDefined();
        expect(queryByText(defaultLabels.empty.enUS.description ?? '')).toBeNull();
    });

    it.each([
        { variant: PlaceholderVariant.ERROR, glyph: 'lucide-circle-alert', alt: 'Error' },
        { variant: PlaceholderVariant.ERROR_LIST, glyph: 'lucide-list-x', alt: 'Error' },
        { variant: PlaceholderVariant.NOT_FOUND, glyph: 'lucide-search-x', alt: 'Not found' },
        { variant: PlaceholderVariant.EMPTY, glyph: 'lucide-square-mouse-pointer', alt: 'Empty' },
        { variant: PlaceholderVariant.EMPTY_BOX, glyph: 'lucide-inbox', alt: 'Empty box' },
    ])('should render the $glyph icon on a FeaturedIcon plate for $variant variant', ({ variant, glyph }) => {
        const { getByTestId } = render(
            <ThemeConfig mode="light">
                <Placeholder variant={variant} />
            </ThemeConfig>,
        );

        const icon = getByTestId(`ring-placeholder-${variant}-icon`);

        expect(icon.classList.contains('ring-featuredicon')).toBe(true);
        expect(icon.querySelector(`svg.${glyph}`)).not.toBeNull();
        expect(icon.querySelector('[aria-hidden="true"] svg')).not.toBeNull();
    });

    it.each([
        { variant: PlaceholderVariant.ERROR, color: 'error' },
        { variant: PlaceholderVariant.ERROR_LIST, color: 'error' },
        { variant: PlaceholderVariant.NOT_FOUND, color: 'default' },
        { variant: PlaceholderVariant.EMPTY, color: 'default' },
        { variant: PlaceholderVariant.EMPTY_BOX, color: 'default' },
    ])('should draw an 80 px $color plate 24 px above the labels for $variant variant', ({ variant, color }) => {
        let palette: Palette | undefined;

        const PaletteProbe = (): null => {
            palette = useTheme().palette;

            return null;
        };

        const { getByTestId } = render(
            <ThemeConfig mode="light">
                <PaletteProbe />
                <Placeholder variant={variant} />
            </ThemeConfig>,
        );

        const icon = getByTestId(`ring-placeholder-${variant}-icon`);
        const plate = icon.firstElementChild as HTMLElement;
        const glyphColor = color === 'error' ? palette?.error.main : palette?.action.active;

        expect(getComputedStyle(icon)).toMatchObject({ width: '80px', height: '80px' });
        expect(getComputedStyle(plate).fontSize).toBe('32px');
        expect(getComputedStyle(plate).color).toBe(asComputed(glyphColor ?? ''));
        expect(getComputedStyle((icon.parentElement as HTMLElement).nextElementSibling as HTMLElement).marginTop).toBe(
            '24px',
        );
    });

    it.each([
        { density: 'standard', margin: '32px', gap: '24px', fontSize: '1rem', footerBoxes: 1 },
        { density: 'compact', margin: '0px', gap: '8px', fontSize: '0.875rem', footerBoxes: 0 },
    ] as const)(
        'should put $gap between the icon and the labels, $margin around and a $fontSize description when density is $density',
        ({ density, margin, gap, fontSize, footerBoxes }) => {
            const { getByTestId, getByText } = render(
                <ThemeConfig mode="light">
                    <Placeholder
                        variant={PlaceholderVariant.EMPTY}
                        density={density}
                        labels={{ header: 'Header', description: 'Description' }}
                    />
                </ThemeConfig>,
            );

            const root = getByTestId('ring-placeholder-empty');
            const labels = getByText('Header').parentElement as HTMLElement;

            expect(getComputedStyle(root).marginTop).toBe(margin);
            expect(getComputedStyle(labels).marginTop).toBe(gap);
            expect(getComputedStyle(getByText('Description')).fontSize).toBe(fontSize);
            // Without a footer, only the medium size keeps the empty footer box below the labels.
            expect(root.children).toHaveLength(2 + footerBoxes);
        },
    );

    it('should limit the texts to 340 px in both densities', () => {
        const { getAllByText } = render(
            <ThemeConfig mode="light">
                <Placeholder labels={{ header: 'Header' }} />
                <Placeholder labels={{ header: 'Header' }} density="compact" />
            </ThemeConfig>,
        );

        const [standard, compact] = getAllByText('Header').map((header) => header.parentElement as HTMLElement);

        expect(getComputedStyle(standard).maxWidth).toBe('340px');
        expect(getComputedStyle(compact).maxWidth).toBe('340px');
    });

    it('should show new labels in the same commit as the new props', () => {
        const committed: string[] = [];

        const CommitProbe = (): null => {
            useLayoutEffect(() => {
                committed.push(document.querySelector('[data-testid^="ring-placeholder"] h6')?.textContent ?? '');
            });

            return null;
        };

        const { rerender } = render(
            <>
                <Placeholder labels={{ header: 'First' }} />
                <CommitProbe />
            </>,
        );

        rerender(
            <>
                <Placeholder labels={{ header: 'Second' }} />
                <CommitProbe />
            </>,
        );

        expect(committed).toEqual(['First', 'Second']);
    });

    it.each([
        { variant: PlaceholderVariant.ERROR, alt: 'Error' },
        { variant: PlaceholderVariant.ERROR_LIST, alt: 'Error' },
        { variant: PlaceholderVariant.NOT_FOUND, alt: 'Not found' },
        { variant: PlaceholderVariant.EMPTY, alt: 'Empty' },
        { variant: PlaceholderVariant.EMPTY_BOX, alt: 'Empty box' },
        { variant: 'offline' as PlaceholderVariant, alt: 'Error' },
    ])('should keep an image with the alt text "$alt" for $variant variant', ({ variant, alt }) => {
        const { getByAltText, getByRole } = render(
            <ThemeConfig mode="light">
                <Placeholder variant={variant} labels={{ header: 'Header' }} />
            </ThemeConfig>,
        );

        expect(getByAltText(alt).tagName).toBe('IMG');
        expect(getByRole('img', { name: alt })).toBe(getByAltText(alt));
        expect(getComputedStyle(getByAltText(alt))).toMatchObject({
            position: 'absolute',
            width: '1px',
            height: '1px',
        });
    });

    it('should render the error icon for a variant outside PlaceholderVariant when labels are provided', () => {
        const { getByTestId, getByRole } = render(
            <ThemeConfig mode="light">
                <Placeholder variant={'offline' as PlaceholderVariant} labels={{ header: 'You are offline' }} />
            </ThemeConfig>,
        );

        expect(getByRole('heading', { name: 'You are offline' })).toBeDefined();
        expect(getByTestId('ring-placeholder-offline-icon').querySelector('svg.lucide-circle-alert')).not.toBeNull();
    });

    it('keeps the hidden alt image inside the placeholder, so a parent that clips the placeholder clips it too', () => {
        const { getByRole, getByTestId } = render(
            <ThemeConfig mode="light">
                <Placeholder variant={PlaceholderVariant.NOT_FOUND} />
            </ThemeConfig>,
        );

        expect(getComputedStyle(getByRole('img', { hidden: true })).position).toBe('absolute');
        expect(getComputedStyle(getByTestId('ring-placeholder-not_found')).position).toBe('relative');
    });

    it('should render custom image element when img prop is provided', () => {
        const { getByTestId, container } = render(
            <ThemeConfig mode="light">
                <Placeholder img={<span data-testid="custom-placeholder-icon">icon</span>} />
            </ThemeConfig>,
        );

        expect(getByTestId('custom-placeholder-icon')).toBeDefined();
        expect(container.querySelector('.ring-featuredicon')).toBeNull();
    });

    it('should render buttons with data test ids and call provided onClick handler', () => {
        const handleClick = vi.fn();
        const buttons: ButtonProps[] = [
            {
                children: 'Retry',
                onClick: handleClick,
            },
            {
                children: 'Details',
            },
        ];

        const { getByTestId, getByText } = render(
            <ThemeConfig mode="light">
                <Placeholder buttons={buttons} dataTestIdSuffix="actions" />
            </ThemeConfig>,
        );

        fireEvent.click(getByText('Retry'));

        expect(handleClick).toHaveBeenCalledTimes(1);
        expect(getByTestId('ring-placeholder-actions-error-button-0')).toBeDefined();
        expect(getByTestId('ring-placeholder-actions-error-button-1')).toBeDefined();
    });

    it('should fall back to enUS labels when language does not exist in defaults', () => {
        const { getByText } = render(
            <ThemeConfig mode="light">
                <Placeholder variant={PlaceholderVariant.EMPTY_BOX} language={'deDE' as CommonLanguages} />
            </ThemeConfig>,
        );

        expect(getByText(defaultLabels.empty_box.enUS.description ?? '')).toBeDefined();
    });
});
