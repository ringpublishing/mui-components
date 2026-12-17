import {
    Button,
    Card,
    Dialog,
    IconButton,
    Typography,
    type ButtonProps,
    type CardProps,
    type DialogProps,
    type IconButtonProps,
    type TypographyProps,
} from '@mui/material';
import { styled, type SxProps, type Theme } from '@mui/material/styles';
import type { RingCommentsClassKey, RingCommentsOwnerState } from '@ringpublishing/mui-theme';
import {
    createRingSlotStyle,
    type RingSlot,
    type RingSlotOwnerStateProps,
} from '../../../helpers/ringComponentSlots.js';

/*
 * Every part of `Comments2` is a slot of `RingComments`. Its base style is the theme's
 * `theme.ringComponents.RingComments[slot]`; what an application sets in
 * `theme.components.RingComments.styleOverrides[slot]` is layered on top by MUI.
 */
const name = 'RingComments';

type CommentsOwnerStateProps = RingSlotOwnerStateProps<RingCommentsOwnerState>;
type Slot<P> = RingSlot<P, RingCommentsOwnerState>;

/**
 * The `ownerState` of a slot whose look does not change. Every slot takes one: MUI calls an application's style
 * override of any slot with the props of each slot.
 */
export const EMPTY_OWNER_STATE: RingCommentsOwnerState = Object.freeze({});

const fromTheme = createRingSlotStyle<RingCommentsClassKey, RingCommentsOwnerState>(name);

/**
 * Class of the box of a card's buttons (the `actions` slot): the theme shows it on hover, on focus and on a screen
 * without hover.
 */
export const COMMENT_ACTIONS_CLASS = 'ring-comments2-item-actions';

export const CommentsRoot = styled('div', { name, slot: 'Root' })<CommentsOwnerStateProps>(fromTheme('root'));
export const CommentsComposer: Slot<CardProps> = styled(Card, { name, slot: 'Composer' })<CommentsOwnerStateProps>(
    fromTheme('composer'),
);
export const CommentsFormActions = styled('div', { name, slot: 'FormActions' })<CommentsOwnerStateProps>(
    fromTheme('formActions'),
);
export const CommentsListRoot = styled('ul', { name, slot: 'List' })<CommentsOwnerStateProps>(fromTheme('list'));
export const CommentsListItem = styled('div', { name, slot: 'ListItem' })<CommentsOwnerStateProps>(
    fromTheme('listItem'),
);
export const CommentsItemRoot: Slot<CardProps> = styled(Card, { name, slot: 'Item' })<CommentsOwnerStateProps>(
    fromTheme('item'),
);
export const CommentsHeader = styled('div', { name, slot: 'Header' })<CommentsOwnerStateProps>(fromTheme('header'));
export const CommentsAvatar = styled('div', { name, slot: 'Avatar' })<CommentsOwnerStateProps>(fromTheme('avatar'));
export const CommentsHeaderText = styled('div', { name, slot: 'HeaderText' })<CommentsOwnerStateProps>(
    fromTheme('headerText'),
);
export const CommentsDetails: Slot<TypographyProps> = styled(Typography, {
    name,
    slot: 'Details',
})<CommentsOwnerStateProps>(fromTheme('details'));
export const CommentsActions = styled('div', { name, slot: 'Actions' })<CommentsOwnerStateProps>(fromTheme('actions'));
export const CommentsResolveButton: Slot<IconButtonProps> = styled(IconButton, {
    name,
    slot: 'ResolveButton',
})<CommentsOwnerStateProps>(fromTheme('resolveButton'));
export const CommentsMenuButton: Slot<IconButtonProps> = styled(IconButton, {
    name,
    slot: 'MenuButton',
})<CommentsOwnerStateProps>(fromTheme('menuButton'));
export const CommentsText: Slot<TypographyProps> = styled(Typography, { name, slot: 'Text' })<CommentsOwnerStateProps>(
    fromTheme('text'),
);
export const CommentsTextToggle: Slot<ButtonProps> = styled(Button, {
    name,
    slot: 'TextToggle',
})<CommentsOwnerStateProps>(fromTheme('textToggle'));
export const CommentsEditForm = styled('div', { name, slot: 'EditForm' })<CommentsOwnerStateProps>(
    fromTheme('editForm'),
);
export const CommentsResolvedStatus = styled('div', { name, slot: 'ResolvedStatus' })<CommentsOwnerStateProps>(
    fromTheme('resolvedStatus'),
);
export const CommentsResolvedSection = styled('div', { name, slot: 'ResolvedSection' })<CommentsOwnerStateProps>(
    fromTheme('resolvedSection'),
);
export const CommentsResolvedList = styled('ul', { name, slot: 'ResolvedList' })<CommentsOwnerStateProps>(
    fromTheme('resolvedList'),
);
export const CommentsEmptyStateRoot = styled('div', { name, slot: 'EmptyState' })<CommentsOwnerStateProps>(
    fromTheme('emptyState'),
);
export const CommentsDeleteDialog: Slot<DialogProps> = styled(Dialog, {
    name,
    slot: 'DeleteDialog',
})<CommentsOwnerStateProps>(fromTheme('deleteDialog'));
export const CommentsDeleteButton: Slot<IconButtonProps> = styled(IconButton, {
    name,
    slot: 'DeleteButton',
})<CommentsOwnerStateProps>(fromTheme('deleteButton'));

/**
 * The `sx` of a slot that is not an element of `Comments2`, such as an item of its ⋮ menu: the theme's base style, with
 * the application's `theme.components.RingComments.styleOverrides[slot]` on top, as MUI layers it on the other slots.
 */
export function slotSx(
    slot: RingCommentsClassKey,
    ownerState: RingCommentsOwnerState = EMPTY_OWNER_STATE,
): SxProps<Theme> {
    return [
        (theme: Theme): object => fromTheme(slot)({ theme, ownerState }),
        (theme: Theme): object => {
            const override: unknown = theme.components?.RingComments?.styleOverrides?.[slot];

            return (typeof override === 'function' ? override({ theme, ownerState }) : override) ?? {};
        },
    ] as SxProps<Theme>;
}
