import { createRef } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, waitFor, within } from '@testing-library/react';
import { Editor, type Extension } from '@tiptap/react';
import { Heading } from '@tiptap/extension-heading';
import { TextEditor, TextEditorMenuSelectHeading, type TextEditorProps } from '../../../src/index.js';
import { renderWithTheme } from '../../test-utils/theme.js';

// ProseMirror measures the selection when the editor takes focus; jsdom ranges have no geometry.
const rangePrototype = Range.prototype as unknown as Record<string, unknown>;
const originalRects = rangePrototype.getClientRects;
const originalRect = rangePrototype.getBoundingClientRect;

beforeAll(() => {
    rangePrototype.getClientRects = (): DOMRect[] => [];
    rangePrototype.getBoundingClientRect = (): DOMRect => new DOMRect();
});

afterAll(() => {
    rangePrototype.getClientRects = originalRects;
    rangePrototype.getBoundingClientRect = originalRect;
});

async function renderEditor(
    props: Partial<TextEditorProps> = {},
): Promise<ReturnType<typeof renderWithTheme> & { editor: Editor }> {
    const ref = createRef<Editor>();
    const result = renderWithTheme(<TextEditor content="<p>Hello world</p>" onUpdate={vi.fn()} ref={ref} {...props} />);

    await waitFor(() => expect(ref.current).toBeTruthy());

    return { ...result, editor: ref.current as Editor };
}

/** Selects `text`, the first time it occurs in the document. */
function select(editor: Editor, text: string): void {
    let from = -1;

    editor.state.doc.descendants((node, pos) => {
        if (from === -1 && node.isText && node.text?.includes(text)) {
            from = pos + (node.text?.indexOf(text) ?? 0);
        }
    });
    act(() => {
        editor.commands.setTextSelection({ from, to: from + text.length });
    });
}

// Heading is a node; `extensions` takes it cast, as the stories pass it.
const HEADING = Heading.configure({ levels: [1, 2] }) as unknown as Extension;

/** Clicks a menu control whose handler waits for the caller's promise. */
async function clickAndSettle(element: HTMLElement): Promise<void> {
    await act(() => {
        fireEvent.click(element);

        return Promise.resolve();
    });
}

const counterOf = (container: HTMLElement): HTMLElement =>
    container.querySelector('.ring-text-editor .MuiGrid-container') as HTMLElement;

const counterText = (container: HTMLElement): string => counterOf(container).textContent?.replace(/\s+/g, ' ') ?? '';

describe('TextEditor rules', () => {
    it('names the content, every menu control and an image after the root id', async () => {
        const { getByTestId, findByTestId } = await renderEditor({
            dataTestIdSuffix: 'note',
            content: '<p>Hello</p><img src="https://example.com/a.jpg" alt="A" title="A" />',
            onLinkClick: vi.fn(),
            onImageClick: vi.fn(),
            extensions: [HEADING],
            menuControls: [<TextEditorMenuSelectHeading key="heading" levels={[1, 2]} />],
        });

        [
            '',
            '-content',
            '-menu-bold',
            '-menu-italic',
            '-menu-link',
            '-menu-bullet-list',
            '-menu-numbered-list',
            '-menu-image',
            '-menu-heading',
        ].forEach((part) => expect(getByTestId(`ring-texteditor-note${part}`)).toBeDefined());
        expect(await findByTestId('ring-image-node')).toBeDefined();
    });

    it('keeps its class with the caller’s and lets the caller’s sx win', async () => {
        const { getByTestId } = await renderEditor({ className: 'notes', sx: { borderRadius: '2px' } });
        const root = getByTestId('ring-texteditor');

        expect(root.className).toContain('ring-text-editor');
        expect(root.className).toContain('notes');
        expect(getComputedStyle(root).borderRadius).toBe('2px');
        expect(getComputedStyle(root).borderStyle).toBe('solid');
    });

    it('reports every change of the document with the editor and the transaction', async () => {
        const onUpdate = vi.fn();
        const { editor } = await renderEditor({ onUpdate });

        act(() => {
            editor.commands.insertContentAt(editor.state.doc.content.size - 1, '!');
        });

        expect(onUpdate).toHaveBeenCalledTimes(1);
        expect(onUpdate.mock.calls[0][0]).toBe(editor);
        expect(onUpdate.mock.calls[0][1].docChanged).toBe(true);
    });

    it('toggles bold, italic and both lists on the selection and shows which apply', async () => {
        const { editor, getByTestId } = await renderEditor();
        const bold = getByTestId('ring-texteditor-menu-bold');
        const italic = getByTestId('ring-texteditor-menu-italic');

        select(editor, 'Hello');
        fireEvent.click(bold);

        expect(bold.getAttribute('aria-pressed')).toBe('true');
        expect(italic.getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(italic);

        expect(editor.getHTML()).toBe('<p><strong><em>Hello</em></strong> world</p>');
        expect(italic.getAttribute('aria-pressed')).toBe('true');

        select(editor, 'world');

        expect(bold.getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(getByTestId('ring-texteditor-menu-bullet-list'));
        expect(editor.getHTML()).toContain('<ul>');

        fireEvent.click(getByTestId('ring-texteditor-menu-numbered-list'));
        expect(editor.getHTML()).toContain('<ol>');
        expect(editor.getHTML()).not.toContain('<ul>');
    });

    it('turns the selection into the link the caller returns, keeps its bold, and removes it on null', async () => {
        const onLinkClick = vi
            .fn()
            .mockResolvedValueOnce({ href: 'https://example.com', title: 'Example', role: '', text: 'Hi there' })
            .mockResolvedValueOnce(null);
        const { editor, getByTestId } = await renderEditor({
            content: '<p><strong>Hello</strong> world</p>',
            onLinkClick,
        });

        select(editor, 'Hello');
        await clickAndSettle(getByTestId('ring-texteditor-menu-link'));

        expect(onLinkClick).toHaveBeenCalledWith(expect.objectContaining({ href: '', title: '', text: 'Hello' }));
        await waitFor(() => expect(editor.getText()).toBe('Hi there world'));
        select(editor, 'Hi there');
        expect(editor.getAttributes('link')).toMatchObject({ href: 'https://example.com', title: 'Example' });
        expect(editor.isActive('bold')).toBe(true);

        await clickAndSettle(getByTestId('ring-texteditor-menu-link'));

        await waitFor(() => expect(editor.getHTML()).not.toContain('<a'));
        expect(editor.getText()).toBe('Hi there world');
    });

    it('inserts the image the caller returns and nothing on null', async () => {
        const onImageClick = vi
            .fn()
            .mockResolvedValueOnce({ src: 'https://example.com/a.jpg', alt: 'Dunes', title: 'Desert' })
            .mockResolvedValueOnce(null);
        const { editor, getByTestId, findAllByTestId } = await renderEditor({ onImageClick });
        const image = getByTestId('ring-texteditor-menu-image');

        await clickAndSettle(image);

        expect(await findAllByTestId('ring-image-node')).toHaveLength(1);
        expect(editor.getHTML()).toContain('src="https://example.com/a.jpg" alt="Dunes" title="Desert"');

        const before = editor.getHTML();

        await clickAndSettle(image);

        expect(onImageClick).toHaveBeenCalledTimes(2);
        expect(editor.getHTML()).toBe(before);
    });

    it('shows the level under the cursor in the heading select and changes it', async () => {
        const { editor, getByTestId, getByRole } = await renderEditor({
            extensions: [HEADING],
            menuControls: [<TextEditorMenuSelectHeading key="heading" levels={[1, 2]} />],
        });
        const heading = getByTestId('ring-texteditor-menu-heading');

        expect(heading.textContent).toBe('Paragraph');

        select(editor, 'Hello');
        fireEvent.mouseDown(within(heading).getByRole('combobox'));
        fireEvent.click(getByRole('option', { name: 'Heading 2' }));

        expect(editor.getHTML()).toBe('<h2>Hello world</h2>');
        await waitFor(() => expect(heading.textContent).toBe('Heading 2'));

        fireEvent.mouseDown(within(heading).getByRole('combobox'));
        fireEvent.click(getByRole('option', { name: 'Paragraph' }));

        expect(editor.getHTML()).toBe('<p>Hello world</p>');
    });

    it('reads the address and title of a link in the content', async () => {
        const { editor } = await renderEditor({
            content: '<p><a href="https://example.com/a" title="About">About</a></p>',
        });

        select(editor, 'About');

        expect(editor.getAttributes('link')).toMatchObject({ href: 'https://example.com/a', title: 'About' });
    });

    it('counts graphemes against the limit and warns only once it is exceeded', async () => {
        const { container, unmount } = await renderEditor({ content: '<p>Hi 👨‍👩‍👧</p>', limit: 4 });

        expect(counterText(container)).toBe('4 / 4');
        expect(counterOf(container).querySelector('svg')).toBeNull();

        unmount();

        const over = await renderEditor({ content: '<p>Hello</p>', limit: 4 });

        expect(counterText(over.container)).toBe('5 / 4');
        expect(counterOf(over.container).querySelector('svg')).not.toBeNull();
    });

    it('lets a change exceed the limit by default and otherwise blocks it, cutting a paste to the limit', async () => {
        const free = await renderEditor({ content: '<p>abc</p>', limit: 5 });

        act(() => {
            free.editor.commands.insertContentAt(4, 'defgh');
        });

        expect(free.editor.getText()).toBe('abcdefgh');

        free.unmount();

        const { editor } = await renderEditor({ content: '<p>abc</p>', limit: 5, allowExceedLimit: false });

        act(() => {
            editor.commands.insertContentAt(4, 'defgh');
        });

        expect(editor.getText()).toBe('abc');

        act(() => {
            editor.commands.insertContentAt(4, 'de');
        });

        expect(editor.getText()).toBe('abcde');

        const pasted = await renderEditor({ content: '<p>abcd</p>', limit: 5, allowExceedLimit: false });

        act(() => {
            // A paste replaces the selection and leaves the cursor after the pasted text.
            pasted.editor.commands.setTextSelection(5);
            pasted.editor.view.dispatch(pasted.editor.state.tr.insertText('XYZ').setMeta('paste', true));
        });

        expect(pasted.editor.getText()).toBe('abcdX');
    });

    it('adds the caller’s extensions and puts the caller’s menu controls after its own', async () => {
        const { editor, getByTestId } = await renderEditor({
            content: '<h2>Title</h2>',
            extensions: [HEADING],
            menuControls: [<button key="custom" type="button" data-testid="custom-control" />],
        });
        const custom = getByTestId('custom-control');

        expect(editor.getHTML()).toBe('<h2>Title</h2>');
        expect(custom.parentElement).toBe(getByTestId('ring-texteditor-menu-numbered-list').parentElement);
        expect(custom.previousElementSibling).toBe(getByTestId('ring-texteditor-menu-numbered-list'));
    });
});
