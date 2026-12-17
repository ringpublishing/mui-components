import { describe, expect, it } from 'vitest';
import type { Theme } from '@mui/material';
import { getStringColor } from '@ringpublishing/mui-theme';
import { Avatar, type AvatarSize } from '../../../src/components/Atoms/Avatar/Avatar.js';
import { getCreatedTheme } from '../../../src/theme/theme.js';
import { render, screen } from '../../test-utils/customRenderer.js';

// The browser writes `rgba(…, 1)` as `rgb(…)`; compare colours the way it reports them.
const asComputed = (color: string): string => {
    const probe = document.createElement('div');

    probe.style.color = color;

    return probe.style.color;
};

describe('Avatar rules', () => {
    it('falls back to the default person glyph when the name is only spaces', () => {
        render(<Avatar name="   " />);

        const avatar = screen.getByTestId('ring-avatar');

        expect(avatar.querySelector('svg')).not.toBeNull();
        expect(avatar.textContent).toBe('');
    });

    it('takes the colour of colorKey, not of the name, when the two give different colours', () => {
        const theme = getCreatedTheme('light');
        const byName = getStringColor('Jan Kowalski', theme).fill;
        const byKey = getStringColor('u-1042', theme).fill;

        // Otherwise the test could not tell which of the two the avatar used.
        expect(byKey).not.toBe(byName);

        render(<Avatar name="Jan Kowalski" colorKey="u-1042" />);

        expect(getComputedStyle(screen.getByTestId('ring-avatar')).backgroundColor).toBe(asComputed(byKey));
    });

    it.each([
        ['small', 'caption'],
        ['medium', 'body1'],
        ['large', 'h6'],
    ] as const)('sets the initials of a %s avatar in %s', (size: AvatarSize, variant) => {
        const { fontSize, fontWeight, lineHeight } = getCreatedTheme('light').typography[variant];

        render(<Avatar name="Jan Kowalski" size={size} />);

        const style = getComputedStyle(screen.getByTestId('ring-avatar'));

        expect(style.fontSize).toBe(String(fontSize));
        expect(style.fontWeight).toBe(String(fontWeight));
        expect(style.lineHeight).toBe(String(lineHeight));
    });

    it('applies sx on top of its own styles, as an object, an array or a function', () => {
        render(
            <>
                <Avatar name="A" dataTestIdSuffix="object" sx={{ width: 64 }} />
                <Avatar name="B" dataTestIdSuffix="array" sx={[{ width: 64 }, { height: 48 }]} />
                <Avatar
                    name="C"
                    dataTestIdSuffix="function"
                    sx={(theme: Theme): object => ({ width: theme.spacing(8) })}
                />
            </>,
        );

        const object = getComputedStyle(screen.getByTestId('ring-avatar-object'));
        const array = getComputedStyle(screen.getByTestId('ring-avatar-array'));

        // What sx does not set keeps the avatar's own value.
        expect([object.width, object.height]).toEqual(['64px', '40px']);
        expect([array.width, array.height]).toEqual(['64px', '48px']);
        expect(getComputedStyle(screen.getByTestId('ring-avatar-function')).width).toBe('64px');
    });

    it('lets data-testid replace the generated id, and dataTestId win over it', () => {
        render(
            <>
                <Avatar name="A" data-testid="attribute-avatar" />
                <Avatar name="B" dataTestId="prop-avatar" data-testid="ignored-avatar" />
            </>,
        );

        expect(screen.getByTestId('attribute-avatar').textContent).toBe('A');
        expect(screen.getByTestId('prop-avatar').textContent).toBe('B');
        expect(screen.queryByTestId('ignored-avatar')).toBeNull();
        expect(screen.queryByTestId('ring-avatar')).toBeNull();
    });

    it('is an image named after the person, with or without a photo', () => {
        render(
            <>
                <Avatar name="Jan Kowalski" dataTestIdSuffix="initials" />
                <Avatar name="Anna Nowak" dataTestIdSuffix="photo" src="https://example.com/anna.jpg" />
            </>,
        );

        for (const [suffix, name] of [
            ['initials', 'Jan Kowalski'],
            ['photo', 'Anna Nowak'],
        ]) {
            const avatar = screen.getByTestId(`ring-avatar-${suffix}`);

            expect(avatar.getAttribute('role')).toBe('img');
            expect(avatar.getAttribute('aria-label')).toBe(name);
        }
    });
});
