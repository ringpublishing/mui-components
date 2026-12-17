import React from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { Info } from 'lucide-react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
    ActionBox,
    Autocomplete,
    Detail,
    FileUploader,
    FileUploaderSize,
    Media,
    SearchBox,
    SideRail,
    SplitButton,
    TextField,
} from '../../src/index.js';
import { renderWithTheme } from '../test-utils/theme.js';

/**
 * The tooltips the components render themselves close when the page scrolls; MUI's own tooltip would stay open. How
 * the tooltip decides is covered in `tests/helpers/ScrollDismissTooltip.spec.tsx`.
 */

const REASON = 'Only editors can do it';
const noop = (): void => undefined;

function OpenActionBox(): React.JSX.Element {
    const anchorRef = React.useRef<HTMLButtonElement>(null);

    return (
        <>
            <button ref={anchorRef}>Open</button>
            <ActionBox anchorEl={anchorRef} actions={[{ label: 'Archive', disabled: true, disabledReason: REASON }]} />
        </>
    );
}

interface Case {
    name: string;
    element: React.JSX.Element;
    text: string;
    /** The element the pointer comes over. */
    anchor: () => HTMLElement;
    /** What has to be done before the anchor is there. */
    before?: () => void;
}

const button = (name: string): HTMLElement => screen.getByRole('button', { name });

const CASES: Case[] = [
    {
        name: 'the disabled reason in an ActionBox menu',
        element: <OpenActionBox />,
        before: () => {
            fireEvent.click(button('Open'));
        },
        anchor: () => screen.getByRole('menuitem', { name: 'Archive' }),
        text: REASON,
    },
    {
        name: 'the action of a TextField',
        element: <TextField label="Title" actions={[{ label: 'Copy', icon: <Info />, onClick: noop }]} />,
        anchor: () => button('Copy'),
        text: 'Copy',
    },
    {
        name: 'the action of an Autocomplete',
        element: (
            <Autocomplete
                options={[]}
                labels={{ title: 'Section' }}
                actions={[{ label: 'Create', icon: <Info />, onClick: noop }]}
            />
        ),
        anchor: () => button('Create'),
        text: 'Create',
    },
    {
        name: 'the disabled reason of a SplitButton',
        element: (
            <SplitButton actions={[{ label: 'Publish', onClick: noop, disabled: true, disabledReason: REASON }]} />
        ),
        // The disabled button takes no pointer, the box around it does.
        anchor: () => button('Publish').parentElement as HTMLElement,
        text: REASON,
    },
    {
        name: 'the clear button of a SearchBox',
        element: <SearchBox value="news" onChange={noop} withClearButton={true} labels={{ clear: 'Clear it' }} />,
        anchor: () => button('Clear it'),
        text: 'Clear it',
    },
    {
        name: 'an icon under the media of a Detail',
        element: (
            <Detail
                main={{
                    title: 'Story',
                    mediaProps: {
                        image: 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=',
                        bottomIcons: [{ icon: <Info />, tooltip: 'About', onClick: noop }],
                    },
                }}
            />
        ),
        anchor: () => button('About'),
        text: 'About',
    },
    {
        name: 'an item of a SideRail',
        element: (
            <SideRail
                items={[{ id: 'flags', label: 'Flags', icon: Info }]}
                panels={[{ id: 'flags', content: 'Panel' }]}
            />
        ),
        anchor: () => screen.getByRole('tab', { name: 'Flags' }),
        text: 'Flags',
    },
    {
        name: 'the hint of a FileUploader',
        element: (
            <FileUploader
                size={FileUploaderSize.Small}
                labels={{ dropzone: 'Drag a file here or', uploadButton: 'Browse', hint: 'PDF up to 10 MB' }}
            />
        ),
        anchor: () => screen.getByLabelText('PDF up to 10 MB'),
        text: 'PDF up to 10 MB',
    },
    {
        name: 'an icon at the bottom of a Media',
        element: (
            <Media
                image="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA="
                bottomTooltips={[{ title: 'Locked', icon: <Info /> }]}
            />
        ),
        anchor: () => button('Locked'),
        text: 'Locked',
    },
];

describe('Tooltips of the components', () => {
    beforeAll(() => {
        vi.stubGlobal(
            'ResizeObserver',
            class {
                public observe = vi.fn();

                public unobserve = vi.fn();

                public disconnect = vi.fn();
            },
        );
    });

    it.each(CASES)('closes on a page scroll: $name', async ({ element, before, anchor, text }) => {
        renderWithTheme(element);
        before?.();
        fireEvent.mouseOver(anchor());

        expect((await screen.findByRole('tooltip')).textContent).toBe(text);

        act(() => {
            fireEvent.scroll(document);
        });

        await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    });
});
