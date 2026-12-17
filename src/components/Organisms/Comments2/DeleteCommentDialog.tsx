import React, { useId } from 'react';
import { Button, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';
import { CommentsDeleteDialog, EMPTY_OWNER_STATE } from './slots.js';
import type { Comments2Labels } from './comments2.types.js';

interface DeleteCommentDialogProps {
    isOpen: boolean;
    labels: Required<Comments2Labels>;
    /** Id of the root, `ring-comments[-<suffix>]`. */
    dataTestId: string;
    dialogRef: React.RefObject<HTMLDivElement | null>;
    onCancel: () => void;
    onConfirm: () => void;
}

/**
 * Asks before a comment is deleted and closes on either button. It does not put the focus back itself: the comments
 * decide where it goes.
 */
export function DeleteCommentDialog(props: DeleteCommentDialogProps): React.JSX.Element {
    const { isOpen, labels, dataTestId, dialogRef, onCancel, onConfirm } = props;

    const titleId = useId();
    const descriptionId = useId();

    const dialogDataTestId = `${dataTestId}-delete-dialog`;

    return (
        <CommentsDeleteDialog
            ref={dialogRef}
            ownerState={EMPTY_OWNER_STATE}
            open={isOpen}
            onClose={onCancel}
            disableRestoreFocus={true}
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            data-testid={dialogDataTestId}
        >
            <DialogTitle id={titleId}>{labels.deleteDialogTitle}</DialogTitle>
            <DialogContent>
                <DialogContentText id={descriptionId}>{labels.deleteDialogDescription}</DialogContentText>
            </DialogContent>
            <DialogActions>
                <Button color="inherit" onClick={onCancel} data-testid={`${dialogDataTestId}-cancel`}>
                    {labels.cancel}
                </Button>
                <Button
                    color="error"
                    variant="contained"
                    onClick={onConfirm}
                    data-testid={`${dialogDataTestId}-confirm`}
                >
                    {labels.deleteDialogConfirm}
                </Button>
            </DialogActions>
        </CommentsDeleteDialog>
    );
}
