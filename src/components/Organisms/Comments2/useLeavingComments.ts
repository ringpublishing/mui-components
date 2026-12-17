import { useCallback, useState } from 'react';
import type { CommentId, OpenListItem } from './commentLists.js';

/** How far a comment that left the list without being resolved here has gone out. */
export type LeavePhase = 'fade' | 'collapse';

interface LeavingEntry {
    item: OpenListItem;
    /** Ids of the comments shown above it when it left, the nearest first: they keep it in its place. */
    precedingIds: CommentId[];
    phase: LeavePhase;
}

export interface ShownListItem extends OpenListItem {
    /** Set while the comment, already gone from the list, fades out and collapses. */
    leavePhase?: LeavePhase;
}

export interface LeavingComments {
    /** The open comments with those on their way out in the places they had. */
    shown: ShownListItem[];
    /** The comment has faded out; it collapses next. */
    onFadedOut: (id: CommentId) => void;
    /** The comment has collapsed; it is dropped. */
    onCollapsed: (id: CommentId) => void;
}

function findLeft(previous: readonly ShownListItem[], current: readonly OpenListItem[]): Map<CommentId, LeavingEntry> {
    const currentIds = new Set(current.map((item) => item.comment.id));
    const left = new Map<CommentId, LeavingEntry>();

    previous.forEach((item, index) => {
        // A comment being resolved here has collapsed already when it leaves; one on its way out keeps its phase.
        if (currentIds.has(item.comment.id) || item.resolvePhase || item.leavePhase) {
            return;
        }

        left.set(item.comment.id, {
            item,
            precedingIds: previous
                .slice(0, index)
                .map((preceding) => preceding.comment.id)
                .reverse(),
            phase: 'fade',
        });
    });

    return left;
}

/**
 * `items` with the comments on their way out, each after the nearest comment above it that is still shown. A comment
 * whose neighbour is on its way out too is placed after that neighbour.
 */
function withLeaving(items: readonly OpenListItem[], leaving: ReadonlyMap<CommentId, LeavingEntry>): ShownListItem[] {
    const shown: ShownListItem[] = [...items];
    const unplaced = new Map(leaving);
    const isShown = (id: CommentId): boolean => shown.some((item) => item.comment.id === id);

    while (unplaced.size > 0) {
        let hasPlaced = false;

        for (const [id, entry] of unplaced) {
            const neighbourId = entry.precedingIds.find(
                (precedingId) => unplaced.has(precedingId) || isShown(precedingId),
            );

            if (neighbourId !== undefined && unplaced.has(neighbourId)) {
                continue;
            }

            const neighbourIndex =
                neighbourId === undefined ? -1 : shown.findIndex((item) => item.comment.id === neighbourId);

            shown.splice(neighbourIndex + 1, 0, { ...entry.item, leavePhase: entry.phase });
            unplaced.delete(id);
            hasPlaced = true;
        }

        // Neighbours taken from one shown list cannot wait for each other; this only guards the loop.
        if (!hasPlaced) {
            for (const [id, entry] of unplaced) {
                shown.unshift({ ...entry.item, leavePhase: entry.phase });
                unplaced.delete(id);
            }
        }
    }

    return shown;
}

/**
 * Keeps a comment that left the open list (deleted, or resolved or removed elsewhere) where it was until it has faded
 * out and collapsed. Without animations it leaves at once.
 */
export function useLeavingComments(items: OpenListItem[], isAnimated: boolean): LeavingComments {
    const [previousItems, setPreviousItems] = useState(items);
    const [leaving, setLeaving] = useState<ReadonlyMap<CommentId, LeavingEntry>>(new Map());

    if (previousItems !== items) {
        setPreviousItems(items);

        const left = isAnimated
            ? findLeft(withLeaving(previousItems, leaving), items)
            : new Map<CommentId, LeavingEntry>();
        const ids = new Set(items.map((item) => item.comment.id));
        const kept = [...leaving].filter(([id]) => !ids.has(id));

        if (left.size > 0 || kept.length !== leaving.size) {
            setLeaving(new Map([...kept, ...left]));
        }
    }

    const setPhase = useCallback((id: CommentId, phase: LeavePhase | null): void => {
        setLeaving((current) => {
            const entry = current.get(id);

            if (!entry || entry.phase === phase) {
                return current;
            }

            const next = new Map(current);

            if (phase) {
                next.set(id, { ...entry, phase });
            } else {
                next.delete(id);
            }

            return next;
        });
    }, []);

    const onFadedOut = useCallback((id: CommentId): void => setPhase(id, 'collapse'), [setPhase]);
    const onCollapsed = useCallback((id: CommentId): void => setPhase(id, null), [setPhase]);

    return { shown: withLeaving(items, leaving), onFadedOut, onCollapsed };
}
