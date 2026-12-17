import { createTheme, ThemeProvider, type Theme, type ThemeOptions } from '@mui/material/styles';
import { render } from '@testing-library/react';
import { UserRound } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import {
    NavigationMenu,
    NavigationMenuGroup,
    NavigationMenuItem,
} from '../../../src/components/Molecules/NavigationMenu/NavigationMenu.js';
import { renderWithTheme } from '../../test-utils/theme.js';

/** One element per slot, in the order of `SLOTS`. */
const SLOTS = [
    'root',
    'list',
    'group',
    'groupLabel',
    'groupList',
    'item',
    'itemStartIcon',
    'itemText',
    'itemEndAdornment',
] as const;

function slotElements(container: HTMLElement): Record<(typeof SLOTS)[number], Element> {
    const pick = (selector: string): Element => {
        const element = container.querySelector(selector);

        if (!element) {
            throw new Error(`No element for ${selector}`);
        }

        return element;
    };

    return {
        root: pick('nav'),
        list: pick('nav > ul'),
        group: pick('.ring-navigationmenugroup'),
        groupLabel: pick('.ring-navigationmenugroup > .MuiTypography-root'),
        groupList: pick('.ring-navigationmenugroup > ul'),
        item: pick('.ring-navigationmenuitem'),
        itemStartIcon: pick('.MuiListItemIcon-root'),
        itemText: pick('.MuiListItemText-root'),
        itemEndAdornment: pick('.MuiListItemText-root + span'),
    };
}

function renderEverySlot(theme: Theme): HTMLElement {
    return render(
        <ThemeProvider theme={theme}>
            <NavigationMenu>
                <NavigationMenuGroup label="Access">
                    <NavigationMenuItem startIcon={<UserRound />} endAdornment={3} selected={true}>
                        Users
                    </NavigationMenuItem>
                </NavigationMenuGroup>
            </NavigationMenu>
        </ThemeProvider>,
    ).container;
}

describe('NavigationMenu rules', () => {
    it('puts sx on the nav element', () => {
        const { getByRole } = renderWithTheme(
            <NavigationMenu sx={{ marginTop: '7px' }}>
                <NavigationMenuItem>Users</NavigationMenuItem>
            </NavigationMenu>,
        );

        expect(getComputedStyle(getByRole('navigation')).marginTop).toBe('7px');
    });

    it('puts className and sx on the list item of a group, next to its own class', () => {
        const { container } = renderWithTheme(
            <NavigationMenu>
                <NavigationMenuGroup label="Access" className="access" sx={{ marginBottom: '9px' }}>
                    <NavigationMenuItem>Users</NavigationMenuItem>
                </NavigationMenuGroup>
            </NavigationMenu>,
        );
        const group = container.querySelector('li.ring-navigationmenugroup') as HTMLElement;

        expect(group.classList.contains('access')).toBe(true);
        expect(getComputedStyle(group).marginBottom).toBe('9px');
    });

    it('renders the label of a group as caption text in a div, not as a heading', () => {
        const { getByText, queryByRole } = renderWithTheme(
            <NavigationMenu>
                <NavigationMenuGroup label="Access">
                    <NavigationMenuItem>Users</NavigationMenuItem>
                </NavigationMenuGroup>
            </NavigationMenu>,
        );
        const label = getByText('Access');

        expect(label.tagName).toBe('DIV');
        expect(label.classList.contains('MuiTypography-caption')).toBe(true);
        expect(queryByRole('heading')).toBeNull();
    });

    it.each([null, false, ''])('renders no label and leaves the list unnamed for the label %j', (label) => {
        const { container } = renderWithTheme(
            <NavigationMenu>
                <NavigationMenuGroup label={label}>
                    <NavigationMenuItem>Users</NavigationMenuItem>
                </NavigationMenuGroup>
            </NavigationMenu>,
        );
        const group = container.querySelector('.ring-navigationmenugroup') as HTMLElement;

        expect(group.children).toHaveLength(1);
        expect(group.querySelector('ul')?.hasAttribute('aria-labelledby')).toBe(false);
    });

    it('takes a zero as the label of a group', () => {
        const { getByRole } = renderWithTheme(
            <NavigationMenu>
                <NavigationMenuGroup label={0}>
                    <NavigationMenuItem>Users</NavigationMenuItem>
                </NavigationMenuGroup>
            </NavigationMenu>,
        );

        expect(getByRole('list', { name: '0' })).toBeTruthy();
    });

    it('wraps an item in a list item without padding and passes the other props to its button', () => {
        const { getByRole } = renderWithTheme(
            <NavigationMenu>
                <NavigationMenuItem sx={{ marginTop: '5px' }} disabled={true}>
                    Archive
                </NavigationMenuItem>
                <NavigationMenuItem href="https://example.com" target="_blank" rel="noopener noreferrer">
                    Help
                </NavigationMenuItem>
            </NavigationMenu>,
        );
        const archive = getByRole('button', { name: 'Archive' });
        const help = getByRole('link', { name: 'Help' });

        expect(archive.parentElement?.tagName).toBe('LI');
        expect(archive.parentElement?.classList.contains('MuiListItem-padding')).toBe(false);
        expect(getComputedStyle(archive).marginTop).toBe('5px');
        expect(archive.getAttribute('aria-disabled')).toBe('true');
        expect(help.getAttribute('target')).toBe('_blank');
        expect(help.getAttribute('rel')).toBe('noopener noreferrer');
    });

    it("styles every slot from the theme's ringComponents entry, the item slots by the state of the item", () => {
        const ITEM_SLOTS = ['item', 'itemStartIcon', 'itemText', 'itemEndAdornment'];
        const styles = Object.fromEntries(
            SLOTS.map((slot, index) => [
                slot,
                ITEM_SLOTS.includes(slot)
                    ? ({ ownerState }: { ownerState: { selected?: boolean } }): object => ({
                          zIndex: ownerState.selected ? index + 1 : 99,
                      })
                    : { zIndex: index + 1 },
            ]),
        );
        const theme = createTheme({ ringComponents: { RingNavigationMenu: styles } } as unknown as ThemeOptions);
        const elements = slotElements(renderEverySlot(theme));

        expect(SLOTS.map((slot) => getComputedStyle(elements[slot]).zIndex)).toEqual(
            SLOTS.map((slot) => String(SLOTS.indexOf(slot) + 1)),
        );
    });

    it("layers an application's styleOverrides over the theme's style, slot by slot", () => {
        const base = Object.fromEntries(SLOTS.map((slot) => [slot, { zIndex: 1, order: 1 }]));
        const overrides = Object.fromEntries(SLOTS.map((slot, index) => [slot, { order: index + 10 }]));
        const theme = createTheme({
            ringComponents: { RingNavigationMenu: base },
            components: { RingNavigationMenu: { styleOverrides: overrides } },
        } as unknown as ThemeOptions);
        const elements = slotElements(renderEverySlot(theme));

        expect(SLOTS.map((slot) => getComputedStyle(elements[slot]).order)).toEqual(
            SLOTS.map((slot) => String(SLOTS.indexOf(slot) + 10)),
        );
        expect(SLOTS.map((slot) => getComputedStyle(elements[slot]).zIndex)).toEqual(SLOTS.map(() => '1'));
    });
});
