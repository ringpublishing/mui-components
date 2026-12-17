import { describe, expect, it } from 'vitest';
import { Avatar, type AvatarSize } from '../../../src/components/Atoms/Avatar/Avatar.js';
import { AvatarGroup } from '../../../src/components/Molecules/AvatarGroup/AvatarGroup.js';
import { getCreatedTheme } from '../../../src/theme/theme.js';
import { render, screen } from '../../test-utils/customRenderer.js';

const PEOPLE = [
    'Jan Kowalski',
    'Anna Nowak',
    'Piotr Wiśniewski',
    'Maria Wójcik',
    'Tomasz Lewandowski',
    'Ewa Zielińska',
    'Paweł Kamiński',
];

const avatars = (count = PEOPLE.length): React.JSX.Element[] =>
    PEOPLE.slice(0, count).map((name) => <Avatar key={name} name={name} />);

const surplusOf = (testId = 'ring-avatargroup'): HTMLElement => {
    const surplus = screen.getByTestId(testId).querySelector('.MuiAvatarGroup-avatar:not(.ring-avatar)');

    if (!(surplus instanceof HTMLElement)) {
        throw new Error('No counter rendered');
    }

    return surplus;
};

describe('AvatarGroup rules', () => {
    it('shows five items by default: four avatars and a counter for the rest', () => {
        render(<AvatarGroup>{avatars()}</AvatarGroup>);

        expect(screen.getAllByTestId('ring-avatar')).toHaveLength(4);
        expect(surplusOf().querySelector('[aria-hidden="true"]')?.textContent).toBe('+3');
    });

    it('shows no fewer than two items, whatever max says', () => {
        render(<AvatarGroup max={1}>{avatars(4)}</AvatarGroup>);

        expect(screen.getAllByTestId('ring-avatar')).toHaveLength(1);
        expect(surplusOf().querySelector('[aria-hidden="true"]')?.textContent).toBe('+3');
    });

    it('is large by default, avatars and counter alike', () => {
        render(<AvatarGroup max={2}>{avatars(3)}</AvatarGroup>);

        expect(getComputedStyle(screen.getByTestId('ring-avatar')).width).toBe('40px');
        expect(getComputedStyle(surplusOf()).width).toBe('40px');
        expect(getComputedStyle(surplusOf()).height).toBe('40px');
    });

    it.each([
        ['small', 'caption'],
        ['medium', 'subtitle2'],
        ['large', 'subtitle1'],
    ] as const)('sets the counter of a %s group in %s', (size: AvatarSize, variant) => {
        const { fontSize, fontWeight, lineHeight } = getCreatedTheme('light').typography[variant];

        render(
            <AvatarGroup size={size} max={2}>
                {avatars(3)}
            </AvatarGroup>,
        );

        const style = getComputedStyle(surplusOf());

        expect(style.fontSize).toBe(String(fontSize));
        expect(style.fontWeight).toBe(String(fontWeight));
        expect(style.lineHeight).toBe(String(lineHeight));
    });

    it('is only as wide as its avatars, and takes sx on top of its own styles as an object or an array', () => {
        render(
            <>
                <AvatarGroup dataTestIdSuffix="plain">{avatars(2)}</AvatarGroup>
                <AvatarGroup dataTestIdSuffix="object" sx={{ p: 1 }}>
                    {avatars(2)}
                </AvatarGroup>
                <AvatarGroup dataTestIdSuffix="array" sx={[{ p: 1 }, { width: 200 }]}>
                    {avatars(2)}
                </AvatarGroup>
            </>,
        );

        const plain = getComputedStyle(screen.getByTestId('ring-avatargroup-plain'));
        const object = getComputedStyle(screen.getByTestId('ring-avatargroup-object'));
        const array = getComputedStyle(screen.getByTestId('ring-avatargroup-array'));

        expect(plain.width).toBe('fit-content');
        expect([object.width, object.paddingTop]).toEqual(['fit-content', '8px']);
        expect([array.width, array.paddingTop]).toEqual(['200px', '8px']);
    });

    it('lets data-testid replace the generated id, and keeps the ring- class next to the one passed in', () => {
        render(
            <AvatarGroup data-testid="attribute-group" className="extra">
                {avatars(2)}
            </AvatarGroup>,
        );

        expect(Array.from(screen.getByTestId('attribute-group').classList)).toEqual(
            expect.arrayContaining(['ring-avatargroup', 'extra']),
        );
        expect(screen.queryByTestId('ring-avatargroup')).toBeNull();
    });

    it('hides the "+N" from assistive technology and the name of the counter from the eye', () => {
        render(<AvatarGroup max={2}>{avatars(4)}</AvatarGroup>);

        const texts = Array.from(surplusOf().children).map((child) => [
            child.getAttribute('aria-hidden'),
            child.textContent,
        ]);

        expect(texts).toEqual([
            ['true', '+3'],
            [null, '3 more'],
        ]);

        const name = getComputedStyle(surplusOf().children[1]);

        expect([name.position, name.width, name.height, name.overflow]).toEqual(['absolute', '1px', '1px', 'hidden']);
    });
});
