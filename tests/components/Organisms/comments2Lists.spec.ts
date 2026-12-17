import { describe, expect, it } from 'vitest';
import {
    deriveCommentLists,
    type CommentId,
    type ResolvingEntry,
} from '../../../src/components/Organisms/Comments2/commentLists.js';
import type { Comments2CommentProps } from '../../../src/components/Organisms/Comments2/comments2.types.js';

function comment(id: number, isResolved = false): Comments2CommentProps {
    return { id, text: `Comment ${id}`, creationTime: '', author: 'A', isOwner: false, isResolved };
}

function entry(snapshot: Comments2CommentProps, precedingIds: CommentId[]): ResolvingEntry {
    return { snapshot, precedingIds, phase: 'fade' };
}

function openIds(lists: ReturnType<typeof deriveCommentLists>): CommentId[] {
    return lists.open.map((item) => item.comment.id);
}

describe('deriveCommentLists', () => {
    it('splits the comments into open and resolved ones, keeping their order', () => {
        const lists = deriveCommentLists([comment(1), comment(2, true), comment(3), comment(4, true)], new Map());

        expect(openIds(lists)).toEqual([1, 3]);
        expect(lists.resolved.map(({ id }) => id)).toEqual([2, 4]);
    });

    it('keeps a comment being resolved among the open ones, in its place, and out of the resolved ones', () => {
        // The application moved comment 2 to the resolved ones at the end of the array.
        const resolving = new Map([[2, entry(comment(2), [1])]]);
        const lists = deriveCommentLists([comment(1), comment(3), comment(2, true)], resolving);

        expect(openIds(lists)).toEqual([1, 2, 3]);
        expect(lists.open[1].resolvePhase).toBe('fade');
        expect(lists.resolved).toEqual([]);
    });

    it('shows the snapshot of a comment the application has already removed', () => {
        const snapshot = comment(1);
        const lists = deriveCommentLists([comment(2)], new Map([[1, entry(snapshot, [])]]));

        expect(lists.open.map((item) => item.comment)).toEqual([snapshot, comment(2)]);
    });

    it('keeps the order of neighbours resolved together, whichever was resolved first', () => {
        const all = [comment(1), comment(2, true), comment(3, true), comment(4)];
        const secondFirst = new Map([
            [3, entry(comment(3), [2, 1])],
            [2, entry(comment(2), [1])],
        ]);
        const firstFirst = new Map([
            [2, entry(comment(2), [1])],
            [3, entry(comment(3), [2, 1])],
        ]);

        expect(openIds(deriveCommentLists(all, secondFirst))).toEqual([1, 2, 3, 4]);
        expect(openIds(deriveCommentLists(all, firstFirst))).toEqual([1, 2, 3, 4]);
    });

    it('puts a comment whose neighbours above are all gone at the top', () => {
        const lists = deriveCommentLists([comment(3), comment(2, true)], new Map([[2, entry(comment(2), [1])]]));

        expect(openIds(lists)).toEqual([2, 3]);
    });
});
