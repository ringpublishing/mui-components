import React from 'react';
import { EllipsisVertical, Pencil, Trash2 } from 'lucide-react';
import { getLucideSizeFromFontSize } from '../../../helpers/lucideSize.js';
import { RingLucideIcon } from '../../../helpers/RingLucideIcon.js';
import { ActionBox, type ActionBoxItem } from '../../Molecules/ActionBox/ActionBox.js';
import { CommentsMenuButton, slotSx } from './slots.js';
import type { Comments2CommentProps, Comments2Labels } from './comments2.types.js';

interface CommentMenuProps {
    comment: Comments2CommentProps;
    labels: Required<Comments2Labels>;
    ariaLabel: string;
    /** Id of the comment's card; the button and the menu hang off it. */
    dataTestId: string;
    /** Takes the ⋮ button, which the menu is anchored to. */
    anchorRef: React.RefObject<HTMLButtonElement | null>;
    /** Called with the ⋮ button when it mounts and with null when it unmounts. */
    buttonRef: (element: HTMLButtonElement | null) => void;
    onOpenChange: (isOpen: boolean) => void;
    /** Without it the menu has no Edit. */
    onEdit?: (id: Comments2CommentProps['id']) => void;
    /** Without it the menu has no Delete. */
    onDelete?: (id: Comments2CommentProps['id']) => void;
}

/**
 * The ⋮ button of an own comment and its menu: Edit and Delete, each with an icon and only with its callback; Delete
 * takes the `deleteMenuItem` slot. While the comment is pending, the button stays focusable but opens nothing.
 */
export function CommentMenu(props: CommentMenuProps): React.JSX.Element | null {
    const { comment, labels, ariaLabel, dataTestId, anchorRef, buttonRef, onOpenChange, onEdit, onDelete } = props;
    const isPending = Boolean(comment.isPending);

    const actions: ActionBoxItem[] = [];

    if (onEdit) {
        actions.push({
            label: labels.edit,
            icon: <RingLucideIcon icon={Pencil} fontSize="small" />,
            dataTestId: `${dataTestId}-edit`,
            onClick: (): void => onEdit(comment.id),
        });
    }

    if (onDelete) {
        actions.push({
            label: labels.delete,
            icon: <RingLucideIcon icon={Trash2} fontSize="small" />,
            sx: slotSx('deleteMenuItem'),
            dataTestId: `${dataTestId}-delete`,
            onClick: (): void => onDelete(comment.id),
        });
    }

    if (actions.length === 0) {
        return null;
    }

    return (
        <>
            <CommentsMenuButton
                ref={(element: HTMLButtonElement | null): void => {
                    anchorRef.current = element;
                    buttonRef(element);
                }}
                size="small"
                aria-label={ariaLabel}
                aria-disabled={isPending || undefined}
                data-testid={`${dataTestId}-actions`}
                ownerState={{ pending: isPending }}
            >
                <EllipsisVertical size={getLucideSizeFromFontSize('small')} aria-hidden={true} />
            </CommentsMenuButton>
            {/* The menu opens on a click of its anchor, so a pending comment has none. */}
            {isPending ? null : (
                <ActionBox
                    actions={actions}
                    anchorEl={anchorRef}
                    placement="bottom-end"
                    dataTestId={`${dataTestId}-menu`}
                    onOpen={(): void => onOpenChange(true)}
                    onClose={(): void => onOpenChange(false)}
                />
            )}
        </>
    );
}
