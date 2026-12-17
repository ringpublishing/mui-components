import { describe, expect, it } from 'vitest';
import { ImageOff } from 'lucide-react';
import { FeaturedIcon } from '../../../src/components/Atoms/FeaturedIcon/FeaturedIcon.js';
import { renderWithTheme, WithRingThemeHOC } from '../../test-utils/theme.js';

describe('FeaturedIcon rules', () => {
    it('takes a replacement id through dataTestId or data-testid', () => {
        const { getByTestId, rerender } = renderWithTheme(<FeaturedIcon icon={ImageOff} dataTestId="empty-photo" />);

        expect(getByTestId('empty-photo').className).toContain('ring-featuredicon');

        rerender(WithRingThemeHOC(<FeaturedIcon icon={ImageOff} data-testid="empty-video" />));

        expect(getByTestId('empty-video').className).toContain('ring-featuredicon');
    });

    it('keeps its class with the caller’s and takes sx as an object, an array or a function', () => {
        const { getByTestId, rerender } = renderWithTheme(
            <FeaturedIcon icon={ImageOff} className="empty" sx={{ marginTop: '3px' }} />,
        );
        const style = (): CSSStyleDeclaration => getComputedStyle(getByTestId('ring-featuredicon'));

        expect(getByTestId('ring-featuredicon').className).toContain('empty');
        expect(style().marginTop).toBe('3px');
        expect(style().width).toBe('60px');

        rerender(
            WithRingThemeHOC(<FeaturedIcon icon={ImageOff} sx={[{ marginTop: '5px' }, { marginBottom: '6px' }]} />),
        );

        expect([style().marginTop, style().marginBottom]).toEqual(['5px', '6px']);

        rerender(WithRingThemeHOC(<FeaturedIcon icon={ImageOff} sx={(): object => ({ marginTop: '7px' })} />));

        expect(style().marginTop).toBe('7px');
    });
});
