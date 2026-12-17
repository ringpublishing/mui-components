import { useCallback, useMemo, useState } from 'react';
import type { CommentId } from './commentLists.js';
import type {
    Comments2CommentProps,
    CommentsDisplayProps,
    Comments2Labels,
    Comments2Props,
} from './comments2.types.js';

/**
 * Calls a callback of the uncontrolled mode; the first of a success call of its `api`, `api.setError` or its promise
 * settling decides, and a rejected promise or a blank message shows `fallbackErrorMessage`. Later calls change nothing,
 * except a success call of the `api` after the promise has fulfilled, which still reports its data with `isLate`: the
 * request has ended already, and another one may be running.
 */
function runUncontrolledCallback<T>(
    invoke: (succeed: (data?: T) => void, fail: (errorMessage: string) => void) => unknown,
    onSuccess: (data: T | undefined, isLate: boolean) => void,
    onError: (errorMessage: string) => void,
    fallbackErrorMessage: string,
): void {
    let outcome: 'none' | 'fulfilled' | 'succeeded' | 'failed' = 'none';

    function succeed(data?: T): void {
        if (outcome === 'none' || outcome === 'fulfilled') {
            const isLate = outcome === 'fulfilled';

            outcome = 'succeeded';
            onSuccess(data, isLate);
        }
    }

    function fulfil(): void {
        if (outcome === 'none') {
            outcome = 'fulfilled';
            onSuccess(undefined, false);
        }
    }

    function fail(errorMessage: string): void {
        if (outcome === 'none') {
            outcome = 'failed';
            onError(typeof errorMessage === 'string' && errorMessage.trim() ? errorMessage : fallbackErrorMessage);
        }
    }

    let result: unknown;

    try {
        result = invoke(succeed, fail);
    } catch {
        fail(fallbackErrorMessage);

        return;
    }

    Promise.resolve(result).then(fulfil, () => fail(fallbackErrorMessage));
}

function withoutKey<T>(collection: ReadonlySet<T>, key: T): ReadonlySet<T> {
    if (!collection.has(key)) {
        return collection;
    }

    const next = new Set(collection);

    next.delete(key);

    return next;
}

/**
 * The uncontrolled mode: holds the comments, calls the callbacks with their `api` and turns what they report into the
 * props the comments are shown with, such as `isPending` and `errorMessage` of a comment.
 */
export function useUncontrolledComments(
    props: Comments2Props,
    labels: Required<Comments2Labels>,
): CommentsDisplayProps {
    const { initialComments, onAdd, onUpdate, onDelete } = props;

    const [comments, setComments] = useState<Comments2CommentProps[]>(() => initialComments ?? []);
    const [isAdding, setIsAdding] = useState(false);
    const [addErrorMessage, setAddErrorMessage] = useState<string | undefined>(undefined);
    const [pendingIds, setPendingIds] = useState<ReadonlySet<CommentId>>(() => new Set());
    const [errorMessages, setErrorMessages] = useState<ReadonlyMap<CommentId, string>>(() => new Map());

    const shownComments = useMemo(
        () =>
            comments.map((comment) => {
                const isPending = pendingIds.has(comment.id);
                const errorMessage = errorMessages.get(comment.id);

                return isPending || errorMessage !== undefined
                    ? {
                          ...comment,
                          isPending: isPending || comment.isPending,
                          errorMessage: errorMessage ?? comment.errorMessage,
                      }
                    : comment;
            }),
        [comments, pendingIds, errorMessages],
    );

    const setCommentError = useCallback((id: CommentId, errorMessage: string | null): void => {
        setErrorMessages((previous) => {
            if (errorMessage === null && !previous.has(id)) {
                return previous;
            }

            const next = new Map(previous);

            if (errorMessage === null) {
                next.delete(id);
            } else {
                next.set(id, errorMessage);
            }

            return next;
        });
    }, []);

    // Pending until `settle`, which shows `errorMessage`, if any.
    const startRequest = useCallback(
        (id: CommentId): ((errorMessage?: string) => void) => {
            setPendingIds((previous) => new Set(previous).add(id));
            setCommentError(id, null);

            return (errorMessage?: string): void => {
                setPendingIds((previous) => withoutKey(previous, id));

                if (errorMessage !== undefined) {
                    setCommentError(id, errorMessage);
                }
            };
        },
        [setCommentError],
    );

    const handleAdd = useCallback(
        (text: string): void => {
            setIsAdding(true);
            setAddErrorMessage(undefined);
            runUncontrolledCallback<Comments2CommentProps>(
                (succeed, fail) => onAdd?.(text, { addComment: succeed, setError: fail }),
                (comment, isLate) => {
                    if (comment) {
                        setComments((previous) => [comment, ...previous]);
                    }

                    if (!isLate) {
                        setIsAdding(false);
                    }
                },
                (errorMessage) => {
                    setAddErrorMessage(errorMessage);
                    setIsAdding(false);
                },
                labels.addError,
            );
        },
        [onAdd, labels.addError],
    );

    const handleUpdate = useCallback(
        (id: CommentId, text: string): void => {
            const settle = startRequest(id);

            runUncontrolledCallback<Partial<Comments2CommentProps>>(
                (succeed, fail) => onUpdate?.(id, text, { updateComment: succeed, setError: fail }),
                (updatedData, isLate) => {
                    setComments((previous) =>
                        previous.map((comment) =>
                            comment.id === id
                                ? { ...comment, ...(isLate ? {} : { text, isModified: true }), ...updatedData }
                                : comment,
                        ),
                    );

                    if (!isLate) {
                        settle();
                    }
                },
                settle,
                labels.updateError,
            );
        },
        [onUpdate, labels.updateError, startRequest],
    );

    const handleDelete = useCallback(
        (id: CommentId): void => {
            const settle = startRequest(id);

            runUncontrolledCallback<undefined>(
                (succeed, fail) => onDelete?.(id, { deleteComment: (): void => succeed(), setError: fail }),
                (data, isLate) => {
                    setComments((previous) => previous.filter((comment) => comment.id !== id));

                    if (!isLate) {
                        settle();
                    }
                },
                settle,
                labels.deleteError,
            );
        },
        [onDelete, labels.deleteError, startRequest],
    );

    const handleDismissError = useCallback(
        (id?: CommentId): void => {
            if (id === undefined) {
                setAddErrorMessage(undefined);
            } else {
                setCommentError(id, null);
            }
        },
        [setCommentError],
    );

    return {
        comments: shownComments,
        onAdd: onAdd ? handleAdd : undefined,
        onUpdate: onUpdate ? handleUpdate : undefined,
        onDelete: onDelete ? handleDelete : undefined,
        isAdding,
        addErrorMessage,
        onDismissError: handleDismissError,
    };
}
