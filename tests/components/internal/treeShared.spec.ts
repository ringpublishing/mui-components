import { afterEach, describe, expect, it, vi } from 'vitest';
import DOMPurify from 'dompurify';
import { getPlainLabel } from '../../../src/components/internal/tree/treeShared.js';

describe('getPlainLabel', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('drops the tags of the search highlight and decodes entities', () => {
        expect(getPlainLabel('<span class="highlight">Sp</span>orts &amp; news')).toBe('Sports & news');
    });

    it('returns an empty text when DOMPurify gives no fragment for the label', () => {
        // DOMPurify returns null for a label it cannot parse; `never` fits every overload of `sanitize`.
        vi.spyOn(DOMPurify, 'sanitize').mockReturnValueOnce(null as never);

        expect(getPlainLabel('<b>Sports</b>')).toBe('');
    });
});
