import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Placeholder, PlaceholderVariant } from '../../../src/components/Molecules/Placeholder/Placeholder.js';
import { CommonLanguages } from '../../../src/helpers/commonTypes.js';
import { ThemeConfig } from '../../../src/theme/theme.js';

const inTheme = (placeholder: React.JSX.Element, language?: CommonLanguages): React.JSX.Element => (
    <ThemeConfig mode="light" language={language}>
        {placeholder}
    </ThemeConfig>
);

describe('Placeholder - content', () => {
    it('shows the error variant when no variant is given', () => {
        const { getByTestId, getByRole } = render(inTheme(<Placeholder />));

        expect(getByTestId('ring-placeholder-error')).toBeTruthy();
        expect(getByRole('img').getAttribute('alt')).toBe('Error');
        expect(getByRole('heading', { level: 6 }).textContent).toBe('An error occurred');
    });

    it.each([
        { variant: PlaceholderVariant.ERROR, alt: 'Error' },
        { variant: PlaceholderVariant.ERROR_LIST, alt: 'Error' },
        { variant: PlaceholderVariant.NOT_FOUND, alt: 'Not found' },
        { variant: PlaceholderVariant.EMPTY, alt: 'Empty' },
        { variant: PlaceholderVariant.EMPTY_BOX, alt: 'Empty box' },
    ])('shows the $alt image for the $variant variant', ({ variant, alt }) => {
        const { getAllByRole } = render(inTheme(<Placeholder variant={variant} />));

        expect(getAllByRole('img').map((image) => image.getAttribute('alt'))).toEqual([alt]);
    });

    it('shows a custom image instead of the built-in one', () => {
        const { getAllByRole } = render(
            inTheme(<Placeholder variant={PlaceholderVariant.NOT_FOUND} img={<img src="custom.svg" alt="Custom" />} />),
        );

        expect(getAllByRole('img').map((image) => image.getAttribute('alt'))).toEqual(['Custom']);
    });

    it('takes the default labels in the language given to it rather than the theme’s', () => {
        const { getByRole } = render(
            inTheme(
                <Placeholder variant={PlaceholderVariant.NOT_FOUND} language={CommonLanguages.plPL} />,
                CommonLanguages.enUS,
            ),
        );

        expect(getByRole('heading', { level: 6 }).textContent).toBe('Brak wyników');
    });

    describe('labels', () => {
        it('renders the header as a level 6 heading, the description and the footer', () => {
            const { getByRole, getByText } = render(
                inTheme(<Placeholder labels={{ header: 'Header', description: 'Description', footer: 'Footer' }} />),
            );

            expect(getByRole('heading', { level: 6 }).textContent).toBe('Header');
            expect(getByText('Description').tagName).toBe('P');
            expect(getByText('Footer').classList.contains('MuiTypography-caption')).toBe(true);
        });

        it('renders no element for a label it is not given', () => {
            const { container, queryByRole } = render(inTheme(<Placeholder labels={{}} />));

            expect(queryByRole('heading')).toBeNull();
            expect(container.querySelector('p')).toBeNull();
            expect(container.querySelector('.MuiTypography-caption')).toBeNull();
        });

        it('shows labels passed after the first render', () => {
            const { getByRole, rerender } = render(
                inTheme(<Placeholder variant={PlaceholderVariant.NOT_FOUND} labels={{ header: 'First' }} />),
            );

            rerender(inTheme(<Placeholder variant={PlaceholderVariant.NOT_FOUND} labels={{ header: 'Second' }} />));

            expect(getByRole('heading', { level: 6 }).textContent).toBe('Second');
        });

        it('switches the default labels to a language passed after the first render', () => {
            const { getByRole, rerender } = render(inTheme(<Placeholder variant={PlaceholderVariant.NOT_FOUND} />));

            expect(getByRole('heading', { level: 6 }).textContent).toBe('No results');

            rerender(inTheme(<Placeholder variant={PlaceholderVariant.NOT_FOUND} language={CommonLanguages.plPL} />));

            expect(getByRole('heading', { level: 6 }).textContent).toBe('Brak wyników');
        });
    });

    describe('buttons and the root', () => {
        it('renders no row of buttons without buttons', () => {
            const { getByTestId, queryByRole, rerender } = render(inTheme(<Placeholder />));

            expect(queryByRole('button')).toBeNull();
            // The image, the labels and the footer: an empty row would add a fourth child and its spacing.
            expect(getByTestId('ring-placeholder-error').children).toHaveLength(3);

            rerender(inTheme(<Placeholder buttons={[{ children: 'Retry' }]} />));

            expect(getByTestId('ring-placeholder-error').children).toHaveLength(4);
        });

        it('lets an sx object override the root’s alignment and margin', () => {
            const { getByTestId, rerender } = render(inTheme(<Placeholder />));

            expect(getComputedStyle(getByTestId('ring-placeholder-error')).alignItems).toBe('center');

            rerender(inTheme(<Placeholder sx={{ alignItems: 'flex-start', m: 0 }} />));

            expect(getComputedStyle(getByTestId('ring-placeholder-error')).alignItems).toBe('flex-start');
            expect(getComputedStyle(getByTestId('ring-placeholder-error')).margin).toBe('0px');
        });

        it('puts className on the root', () => {
            const { getByTestId } = render(inTheme(<Placeholder className="own-class" />));

            expect(getByTestId('ring-placeholder-error').classList.contains('own-class')).toBe(true);
        });
    });
});
