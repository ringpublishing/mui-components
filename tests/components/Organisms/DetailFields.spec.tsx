import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, RenderResult, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material';
import { Info } from 'lucide-react';
import {
    Detail,
    DetailDescriptionItemFieldType,
    DetailDescriptionItemFieldTypes,
    DetailProps,
    EditableFieldType,
    getCreatedTheme,
} from '../../../src/index.js';

function renderDetail(props: DetailProps): RenderResult {
    return render(
        <ThemeProvider theme={getCreatedTheme('light')}>
            <Detail {...props} />
        </ThemeProvider>,
    );
}

/** A Detail with one section holding the given fields. */
const withFields = (fields: DetailDescriptionItemFieldTypes[], props: DetailProps = {}): RenderResult =>
    renderDetail({ ...props, descriptionItems: [{ sectionTitle: 'Metadata', fields }] });

describe('Detail - the root', () => {
    it('carries ring-detail, the caller’s className and the suffixed test id', () => {
        const { getByTestId } = renderDetail({ className: 'own-class', dataTestIdSuffix: 'article' });
        const root = getByTestId('ring-detail-article');

        expect(root.classList.contains('ring-detail')).toBe(true);
        expect(root.classList.contains('own-class')).toBe(true);
    });

    it('shows only the empty placeholder when empty, whatever else it is given', () => {
        const { getByTestId, queryByText, queryByRole } = renderDetail({
            empty: true,
            main: { title: 'Story', onCloseClick: vi.fn() },
            descriptionItems: [{ sectionTitle: 'Metadata', fields: [{ name: 'Author', value: 'Anna' }] }],
            bottomActions: [{ name: 'Publish', onClick: vi.fn() }],
            slots: { afterMain: <span>After main</span> },
        });

        expect(getByTestId('ring-placeholder-detail-empty')).toBeTruthy();
        expect(queryByText('Story')).toBeNull();
        expect(queryByText('Metadata')).toBeNull();
        expect(queryByText('After main')).toBeNull();
        expect(queryByRole('button')).toBeNull();
    });
});

describe('Detail - fields', () => {
    it.each([
        { name: 'its name', field: { alwaysShowTooltip: true }, tooltip: 'Author' },
        {
            name: 'its own title',
            field: { alwaysShowTooltip: true, tooltipTitle: 'Who wrote it' },
            tooltip: 'Who wrote it',
        },
    ])('shows $name in a tooltip over the field name with alwaysShowTooltip', async ({ field, tooltip }) => {
        const { getByText, findByRole } = withFields([{ name: 'Author', value: 'Anna', ...field }]);

        fireEvent.mouseOver(getByText('Author'));

        expect((await findByRole('tooltip')).textContent).toBe(tooltip);
    });

    it('shows a dash for an empty value without an icon and joins an array with commas', () => {
        const { getByText } = withFields([
            { name: 'Author', value: '' },
            { name: 'Tags', value: ['news', 'sport'] },
        ]);

        expect(getByText('Author').nextElementSibling?.textContent).toBe('-');
        expect(getByText('news, sport')).toBeTruthy();
    });

    it('links a value with a url to that url', () => {
        const { getByRole } = withFields([{ name: 'Source', value: 'Agency', url: 'https://example.com/source' }]);

        expect(getByRole('link', { name: 'Agency' }).getAttribute('href')).toBe('https://example.com/source');
    });

    it('elides the middle of a long value, keeps its last 12 characters whole and shows it all in a tooltip', async () => {
        const value = 'IMG_2026_11_21_newsroom_🙂🙂🙂🙂🙂🙂_final.jpg';
        const { getByText, findByRole } = withFields([{ name: 'File', value, truncate: 'middle' }]);
        const tail = getByText('🙂_final.jpg', { exact: false });

        expect(tail.textContent).toBe(Array.from(value).slice(-12).join(''));

        fireEvent.mouseOver(tail);

        expect((await findByRole('tooltip')).textContent).toBe(value);
    });

    it('shows a sub-value under the value', () => {
        const { getByText } = withFields([
            { name: 'Published', value: 'Today', subValue: { label: 'Edited: ', value: 'yesterday' } },
        ]);

        expect(getByText('Edited: yesterday')).toBeTruthy();
    });
});

describe('Detail - chips fields', () => {
    it('renders one chip for a string and none for an empty value', () => {
        const { getAllByText, queryByTestId, getByTestId } = withFields([
            { name: 'Section', value: 'Sport', type: DetailDescriptionItemFieldType.CHIPS },
            { name: 'Tags', value: [], type: DetailDescriptionItemFieldType.CHIPS },
        ]);

        expect(getAllByText('Sport')).toHaveLength(1);
        expect(getByTestId('ring-chipsgroup-detail-1').querySelector('.MuiChip-root')).toBeNull();
        expect(queryByTestId('ring-chipsgroup-detail-1-chip-0-0')).toBeNull();
    });

    it('colours a chip with its badgeColor and hands its onClick the item and the event', () => {
        const onClick = vi.fn();
        const item = { value: 'Breaking', badgeColor: '#000000', onClick };
        const { getByText } = withFields([
            { name: 'Labels', value: [item], type: DetailDescriptionItemFieldType.CHIPS },
        ]);
        // jsdom measures every width as 0, so ChipsGroup hides the chips from the accessibility tree.
        const chip = getByText('Breaking').closest('.MuiChip-root') as HTMLElement;

        fireEvent.click(chip);

        expect(getComputedStyle(chip).backgroundColor).toBe('rgb(0, 0, 0)');
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(onClick.mock.calls[0][0]).toMatchObject({ value: 'Breaking' });
        expect(onClick.mock.calls[0][1]).toHaveProperty('type', 'click');
    });

    it('renders a chip without onClick as plain text, not a button', () => {
        const { getByText } = withFields([
            {
                name: 'Labels',
                value: [{ value: 'Archive' }, { value: 'Breaking', onClick: vi.fn() }],
                type: DetailDescriptionItemFieldType.CHIPS,
            },
        ]);

        expect(getByText('Archive').closest('.MuiChip-root')?.getAttribute('role')).toBeNull();
        expect(getByText('Breaking').closest('.MuiChip-root')?.getAttribute('role')).toBe('button');
    });
});

describe('Detail - editable fields', () => {
    it('submits an edited text field', async () => {
        const user = userEvent.setup();
        const onSubmit = vi.fn().mockResolvedValue(true);
        const { getByRole } = withFields([
            { name: 'Lead', value: 'Old lead', type: DetailDescriptionItemFieldType.EDITABLE, onSubmit },
        ]);

        await user.click(getByRole('button', { name: 'Edit' }));
        const input = getByRole('textbox');
        await user.clear(input);
        await user.type(input, 'New lead{Enter}');

        expect(onSubmit).toHaveBeenCalledWith('New lead');
    });

    describe('select', () => {
        const options = [
            { value: 'draft', label: 'Draft' },
            { value: 'published', label: 'Published' },
        ];
        const selectField = (value: string, onSubmit: (value: string) => Promise<boolean>): RenderResult =>
            withFields([
                {
                    name: 'Status',
                    value,
                    type: DetailDescriptionItemFieldType.EDITABLE,
                    fieldType: EditableFieldType.SELECT,
                    options,
                    onSubmit,
                },
            ]);
        const editButton = (utils: RenderResult): HTMLElement => utils.getByTestId('ring-editableselect-detail-0-edit');

        it('shows a value no option matches as it is', () => {
            const { getByTestId } = selectField('archived', vi.fn());

            expect(getByTestId('ring-editableselect-detail-0').textContent).toBe('archived');
        });

        it('disables the select while a submit is pending and leaves edit mode once it succeeds', async () => {
            let resolve: (value: boolean) => void = () => undefined;
            const onSubmit = vi.fn(() => new Promise<boolean>((done) => (resolve = done)));
            const utils = selectField('draft', onSubmit);

            fireEvent.click(editButton(utils));
            fireEvent.click(utils.getByRole('option', { name: 'Published' }));

            expect(onSubmit).toHaveBeenCalledWith('published');
            await waitFor(() => expect(utils.getByRole('combobox').getAttribute('aria-disabled')).toBe('true'));

            resolve(true);

            await waitFor(() => expect(utils.getByTestId('ring-editableselect-detail-0')).toBeTruthy());
        });

        it('stays in edit mode when the submit fails', async () => {
            const onSubmit = vi.fn().mockResolvedValue(false);
            const utils = selectField('draft', onSubmit);

            fireEvent.click(editButton(utils));
            fireEvent.click(utils.getByRole('option', { name: 'Published' }));

            await waitFor(() => expect(utils.getByRole('combobox').getAttribute('aria-disabled')).toBeNull());
            expect(utils.getByRole('combobox')).toBeTruthy();
        });

        it('opens an enabled select', () => {
            const utils = selectField('draft', vi.fn());

            fireEvent.click(editButton(utils));

            // The open list hides the select from the accessibility tree.
            expect(utils.getByRole('combobox', { hidden: true }).getAttribute('aria-disabled')).toBeNull();
        });

        it('leaves edit mode without a submit when the backdrop of the list is pressed', async () => {
            const onSubmit = vi.fn();
            const utils = selectField('draft', onSubmit);

            fireEvent.click(editButton(utils));
            fireEvent.mouseDown(document.querySelector('.MuiBackdrop-root') as Element);

            await waitFor(() => expect(utils.getByTestId('ring-editableselect-detail-0')).toBeTruthy());
            expect(onSubmit).not.toHaveBeenCalled();
        });

        it('leaves edit mode without a submit on Escape', async () => {
            const onSubmit = vi.fn();
            const utils = selectField('draft', onSubmit);

            fireEvent.click(editButton(utils));

            expect(utils.queryByTestId('ring-editableselect-detail-0')).toBeNull();

            fireEvent.keyDown(document, { key: 'Escape' });

            // The open list hides the select from the accessibility tree, so the way back is read from the preview.
            await waitFor(() => expect(utils.getByTestId('ring-editableselect-detail-0')).toBeTruthy());
            expect(onSubmit).not.toHaveBeenCalled();
        });

        it('leaves edit mode without a second submit when the original value is picked after a failed one', async () => {
            const onSubmit = vi.fn().mockResolvedValue(false);
            const utils = selectField('draft', onSubmit);

            fireEvent.click(editButton(utils));
            fireEvent.click(utils.getByRole('option', { name: 'Published' }));
            await waitFor(() => expect(utils.getByRole('combobox').getAttribute('aria-disabled')).toBeNull());

            fireEvent.mouseDown(utils.getByRole('combobox'));
            fireEvent.click(utils.getByRole('option', { name: 'Draft' }));

            await waitFor(() => expect(utils.getByTestId('ring-editableselect-detail-0')).toBeTruthy());
            expect(onSubmit).toHaveBeenCalledTimes(1);
        });
    });
});

describe('Detail - bottom actions', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('renders only the actions that have a url or an onClick', () => {
        const { getAllByRole } = renderDetail({
            bottomActions: [
                { name: 'Publish', onClick: vi.fn() },
                { name: 'Nothing' },
                { name: 'Open', url: 'https://example.com/article' },
            ],
        });

        expect(getAllByRole('button').map((button) => button.textContent)).toEqual(['Publish', 'Open']);
    });

    it('opens an action’s url in a new tab and runs an action’s onClick with the event', () => {
        const open = vi.spyOn(window, 'open').mockImplementation(() => null);
        const onPublish = vi.fn();
        const { getByRole } = renderDetail({
            bottomActions: [
                { name: 'Publish', onClick: onPublish, icon: <Info /> },
                { name: 'Open', url: 'https://example.com/article' },
            ],
        });

        fireEvent.click(getByRole('button', { name: 'Open' }));
        fireEvent.click(getByRole('button', { name: 'Publish' }));

        expect(open).toHaveBeenCalledWith('https://example.com/article', '_blank', 'noopener, noreferrer');
        expect(onPublish).toHaveBeenCalledTimes(1);
        expect(onPublish.mock.calls[0][0]).toHaveProperty('type', 'click');
    });
});

describe('Detail - test ids of the parts in the fields', () => {
    it('hang the editable, chips and empty placeholder ids off the suffix and the field index', () => {
        const fields: DetailDescriptionItemFieldTypes[] = [
            { name: 'Lead', value: 'Text', type: DetailDescriptionItemFieldType.EDITABLE, onSubmit: vi.fn() },
            { name: 'Tags', value: ['news'], type: DetailDescriptionItemFieldType.CHIPS },
        ];
        const { getByTestId, unmount } = withFields(fields, { dataTestIdSuffix: 'article' });

        expect(getByTestId('ring-editabletext-article-detail-0')).toBeTruthy();
        expect(getByTestId('ring-chipsgroup-article-detail-1')).toBeTruthy();
        unmount();

        const empty = renderDetail({ empty: true, dataTestIdSuffix: 'article' });

        expect(empty.getByTestId('ring-placeholder-article-detail-empty')).toBeTruthy();
    });
});
