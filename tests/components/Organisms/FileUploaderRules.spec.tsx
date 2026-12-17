import { describe, expect, it, vi } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { FileUploader } from '../../../src/components/Organisms/FileUploader/FileUploader.js';
import {
    FileUploaderRejectionReason,
    FileUploaderStatus,
    type FileUploaderFile,
    type FileUploaderRejection,
} from '../../../src/components/Organisms/FileUploader/fileUploader.types.js';
import { formatFileSize } from '../../../src/components/Organisms/FileUploader/helpers/formatFileSize.js';
import { renderWithTheme, WithRingThemeHOC } from '../../test-utils/theme.js';

const labels = { dropzone: 'Drag a file here or', uploadButton: 'Browse' };

const fileOf = (name: string, type: string, size = 4): File => {
    const file = new File(['x'], name, { type });

    Object.defineProperty(file, 'size', { value: size });

    return file;
};

const pick = (input: HTMLElement, files: File[]): void => {
    fireEvent.change(input, { target: { files } });
};

describe('FileUploader rules', () => {
    it('names every part after the root id', () => {
        const files: FileUploaderFile[] = [
            { id: 'a', name: 'cover.jpg', action: { label: 'Replace' } },
            { id: 'b', name: 'data.csv', status: FileUploaderStatus.Error, errorMessage: 'Failed', showRemove: true },
        ];
        const { getByTestId } = renderWithTheme(
            <FileUploader
                labels={labels}
                multiple={true}
                files={files}
                onRetry={vi.fn()}
                dataTestIdSuffix="cover"
                slotProps={{ urlUploadSection: { enabled: true, submitButton: 'Add' } }}
            />,
        );

        [
            '',
            '-dropzone',
            '-input',
            '-browse',
            '-placeholder-icon',
            '-url',
            '-url-input',
            '-url-submit',
            '-expand',
            '-file-a',
            '-file-a-action',
            '-file-a-input',
            '-file-b',
            '-file-b-retry',
            '-file-b-remove',
        ].forEach((part) => expect(getByTestId(`ring-fileuploader-cover${part}`)).toBeDefined());
    });

    it('shows the header for a headline alone and for a description alone, without an empty line', () => {
        const { getByTestId, rerender } = renderWithTheme(<FileUploader labels={labels} headline="Cover image" />);
        const header = (): Element | null => getByTestId('ring-fileuploader').firstElementChild;

        expect(header()?.children).toHaveLength(1);
        expect(header()?.textContent).toBe('Cover image');

        rerender(WithRingThemeHOC(<FileUploader labels={{ ...labels, description: 'JPG or PNG' }} />));

        expect(header()?.children).toHaveLength(1);
        expect(header()?.textContent).toBe('JPG or PNG');
    });

    it('takes any file without accept and compares an exact type whole, in any case', () => {
        const onFilesSelected = vi.fn();
        const onFilesRejected = vi.fn();
        const { getByTestId, rerender } = renderWithTheme(
            <FileUploader labels={labels} multiple={true} onFilesSelected={onFilesSelected} />,
        );
        const anyFile = fileOf('notes.xyz', 'application/x-unknown');

        pick(getByTestId('ring-fileuploader-input'), [anyFile]);

        expect(onFilesSelected).toHaveBeenLastCalledWith([anyFile]);

        rerender(
            WithRingThemeHOC(
                <FileUploader
                    labels={labels}
                    multiple={true}
                    accept="AUDIO/MP4,.pdf"
                    onFilesSelected={onFilesSelected}
                    onFilesRejected={onFilesRejected}
                />,
            ),
        );
        const sibling = fileOf('episode.mp3', 'audio/mpeg');
        const exact = fileOf('episode.m4a', 'audio/mp4');
        const report = fileOf('REPORT.PDF', '');

        pick(getByTestId('ring-fileuploader-input'), [sibling, exact, report]);

        // Files compare equal whatever their names, so the names are compared.
        expect(onFilesSelected.mock.lastCall?.[0].map((file: File) => file.name)).toEqual([
            'episode.m4a',
            'REPORT.PDF',
        ]);
        expect(
            onFilesRejected.mock.lastCall?.[0].map(({ file, reason }: FileUploaderRejection) => [file.name, reason]),
        ).toEqual([['episode.mp3', FileUploaderRejectionReason.FileInvalidType]]);
    });

    it('takes a file exactly as large as maxFileSize', () => {
        const onFilesSelected = vi.fn();
        const onFilesRejected = vi.fn();
        const { getByTestId } = renderWithTheme(
            <FileUploader
                labels={labels}
                maxFileSize={1024}
                onFilesSelected={onFilesSelected}
                onFilesRejected={onFilesRejected}
            />,
        );
        const file = fileOf('limit.pdf', 'application/pdf', 1024);

        pick(getByTestId('ring-fileuploader-input'), [file]);

        expect(onFilesSelected).toHaveBeenCalledWith([file]);
        expect(onFilesRejected).not.toHaveBeenCalled();
    });

    it('drops the drag-over state once the files are dropped', () => {
        const { getByTestId } = renderWithTheme(<FileUploader labels={labels} onFilesSelected={vi.fn()} />);
        const dropzone = getByTestId('ring-fileuploader-dropzone');
        const dataTransfer = { files: [fileOf('a.pdf', 'application/pdf')], types: ['Files'] };

        fireEvent.dragEnter(dropzone, { dataTransfer });
        expect(dropzone.className).toContain('drag-over');

        fireEvent.drop(dropzone, { dataTransfer });
        expect(dropzone.className).not.toContain('drag-over');
    });

    it('calls onRemove and onRetry with the id of the row', () => {
        const onRemove = vi.fn();
        const onRetry = vi.fn();
        const { getByRole } = renderWithTheme(
            <FileUploader
                labels={labels}
                files={[
                    {
                        id: 'f1',
                        name: 'data.csv',
                        status: FileUploaderStatus.Error,
                        errorMessage: 'Failed',
                        showRemove: true,
                    },
                ]}
                onRemove={onRemove}
                onRetry={onRetry}
            />,
        );

        fireEvent.click(getByRole('button', { name: 'Retry upload of data.csv' }));
        fireEvent.click(getByRole('button', { name: 'Remove data.csv' }));

        expect(onRetry).toHaveBeenCalledWith('f1');
        expect(onRemove).toHaveBeenCalledWith('f1');
    });

    it('submits a URL on Enter only, and never an empty one', () => {
        const onSubmit = vi.fn();
        const { getByTestId } = renderWithTheme(
            <FileUploader labels={labels} slotProps={{ urlUploadSection: { enabled: true, onSubmit } }} />,
        );
        const input = getByTestId('ring-fileuploader-url-input');

        fireEvent.change(input, { target: { value: 'https://example.com/a.mp3' } });
        fireEvent.keyPress(input, { key: 'a', code: 'KeyA', charCode: 97 });

        expect(onSubmit).not.toHaveBeenCalled();

        fireEvent.change(input, { target: { value: '   ' } });
        fireEvent.keyPress(input, { key: 'Enter', code: 'Enter', charCode: 13 });
        fireEvent.click(getByTestId('ring-fileuploader-url-submit'));

        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('replaces the hint of the stacked drop area with the error message', () => {
        const hinted = { ...labels, hint: 'PDF up to 10 MB' };
        const { getByTestId, rerender } = renderWithTheme(<FileUploader labels={hinted} />);
        const dropzoneText = (): string => getByTestId('ring-fileuploader-dropzone').textContent ?? '';

        expect(dropzoneText()).toContain('PDF up to 10 MB');

        rerender(WithRingThemeHOC(<FileUploader labels={hinted} errorMessage="Upload failed" />));

        expect(dropzoneText()).not.toContain('PDF up to 10 MB');
        expect(dropzoneText()).toContain('Upload failed');
    });

    it('formats a size in bytes up to 1023 and in kb, mb and gb from each 1024 step', () => {
        expect(formatFileSize(1023)).toBe('1023 Bytes');
        expect(formatFileSize(1024)).toBe('1.0kb');
        expect(formatFileSize(1024 * 1024)).toBe('1.0mb');
        expect(formatFileSize(1024 * 1024 * 1024)).toBe('1.0gb');
        expect(formatFileSize(-1)).toBe('0 Bytes');
        expect(formatFileSize(Number.NaN)).toBe('0 Bytes');
    });
});
