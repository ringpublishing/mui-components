import type { Comments2Labels } from './comments2.types.js';

/** English texts `Comments2` shows where `labels` leaves a key out. */
export const DEFAULT_COMMENTS_LABELS: Required<Comments2Labels> = {
    placeholder: 'Write a comment',
    comment: 'Comment',
    editing: 'Edit comment',
    modified: 'edited',
    cancel: 'Cancel',
    add: 'Add',
    update: 'Update',
    resolve: 'Resolve',
    resolved: 'Resolved',
    reopen: 'Reopen',
    edit: 'Edit',
    delete: 'Delete',
    showMore: 'Show more',
    showLess: 'Show less',
    resolvedSection: 'Resolved ({count})',
    resolvedBy: 'Resolved by {name}',
    deleteDialogTitle: 'Delete this comment?',
    deleteDialogDescription: 'Are you sure you want to delete this comment? This cannot be undone.',
    deleteDialogConfirm: 'Delete',
    emptyTitle: 'No comments yet',
    emptyDescription: 'Add a comment to start the conversation.',
    allResolvedTitle: 'All comments resolved',
    allResolvedDescription: 'Resolved comments are kept below.',
    addError: 'Cannot add the comment.',
    updateError: 'Cannot update the comment.',
    deleteError: 'Cannot delete the comment.',
};

/** `labels` over the English defaults; a key whose value is not a string keeps its default. */
export function mergeCommentsLabels(labels: Partial<Comments2Labels> | undefined): Required<Comments2Labels> {
    const definedLabels = Object.fromEntries(
        Object.entries(labels ?? {}).filter(([, value]) => typeof value === 'string'),
    ) as Partial<Comments2Labels>;

    return { ...DEFAULT_COMMENTS_LABELS, ...definedLabels };
}

/** Replaces each `{key}` in `template` with its value; a placeholder without a value stays as written. */
export function fillLabel(template: string, values: Record<string, string | number>): string {
    return template.replace(/\{(\w+)\}/g, (placeholder: string, key: string) =>
        key in values ? String(values[key]) : placeholder,
    );
}
