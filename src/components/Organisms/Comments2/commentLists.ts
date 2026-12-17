import type { Comments2CommentProps, ResolvePhase } from './comments2.types.js';

export type CommentId = Comments2CommentProps['id'];

/** A comment the user resolved here, from the click until it has collapsed. */
export interface ResolvingEntry {
    /** The comment as it was when the user resolved it. */
    snapshot: Comments2CommentProps;
    /** Ids of the open comments above it at that moment, the nearest first: they keep it in its place. */
    precedingIds: CommentId[];
    phase: ResolvePhase;
}

export type ResolvingRegistry = ReadonlyMap<CommentId, ResolvingEntry>;

export interface OpenListItem {
    comment: Comments2CommentProps;
    resolvePhase?: ResolvePhase;
}

export interface CommentLists {
    /** Open comments, and the comments being resolved in the places they had. */
    open: OpenListItem[];
    /** Resolved comments, without those still being resolved. */
    resolved: Comments2CommentProps[];
}

/**
 * Splits the comments into the open and the resolved list. A comment in `resolving` stays in the open list, where it
 * was, even when `comments` already marks it resolved, moves it or leaves it out, and is not counted as resolved.
 */
export function deriveCommentLists(
    comments: readonly Comments2CommentProps[],
    resolving: ResolvingRegistry,
): CommentLists {
    const open: OpenListItem[] = [];
    const resolved: Comments2CommentProps[] = [];
    const liveById = new Map<CommentId, Comments2CommentProps>();

    for (const comment of comments) {
        liveById.set(comment.id, comment);

        const entry = resolving.get(comment.id);

        if (!comment.isResolved) {
            open.push({ comment, resolvePhase: entry?.phase });
        } else if (!entry) {
            resolved.push(comment);
        }
    }

    for (const [id, entry] of resolving) {
        if (open.some((item) => item.comment.id === id)) {
            continue;
        }

        // Right after the nearest comment that was above it and is still there; the entries are placed one by one,
        // and each lands right after its neighbour, so two of them keep their order whichever is placed first.
        const neighbourIndex = entry.precedingIds
            .map((precedingId) => open.findIndex((item) => item.comment.id === precedingId))
            .find((index) => index !== -1);

        open.splice(neighbourIndex === undefined ? 0 : neighbourIndex + 1, 0, {
            comment: liveById.get(id) ?? entry.snapshot,
            resolvePhase: entry.phase,
        });
    }

    return { open, resolved };
}
