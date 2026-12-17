// Type-level contract: `tsc` (build:check-ts) checks this file; Vitest does not collect `*.test-d.ts`.
import type { CSSObject, Theme } from '@mui/material/styles';
import type {
    RingCommentsClassKey,
    RingCommentsOwnerState,
    RingCommentsSlotStyle,
    RingCommentsStyles,
} from '@ringpublishing/mui-theme';
import type { QueryClient } from '@tanstack/react-query';
import type {
    AnchorHTMLAttributes,
    ComponentProps,
    ForwardRefExoticComponent,
    ReactNode,
    Ref,
    RefAttributes,
} from 'react';
import { describe, expectTypeOf, it } from 'vitest';
import type {
    AccordionProps,
    AccordionSlotProps,
    AccordionSummarySlotProps,
    ActionBoxItem,
    ActiveCardChangeParams,
    AlertAction,
    AlertProps,
    AnyComments2Props,
    AutocompleteOption,
    BottomBarApiRef,
    BottomBarContextState,
    BottomBarSlotProps,
    BulkOperationAction,
    CommentProps,
    Comments2,
    Comments2ActionsLabels,
    Comments2AriaLabels,
    Comments2BaseProps,
    Comments2CommentIdProp,
    Comments2CommentProps,
    Comments2Labels,
    Comments2OnAddApi,
    Comments2OnAddType,
    Comments2OnDeleteApi,
    Comments2OnDeleteType,
    Comments2OnUpdateApi,
    Comments2OnUpdateType,
    Comments2Props,
    ControlledComments2Props,
    CommonComponentProps,
    CommonTreeViewProps,
    createSpacerItem,
    ContentListProps,
    DataToolbarLabels,
    DataViewProps,
    DetailMediaBaseProps,
    DetailMediaBottomIcon,
    FeatureTooltipActions,
    FeatureTooltipProps,
    FilterChip,
    FileUploaderLabels,
    FileUploaderProps,
    FileUploaderRejection,
    FileUploaderRejectionReason,
    GetItemDataTestId,
    InfiniteScrollOptions,
    InputDataProps,
    MediaBottomTooltipProps,
    MediaCardFieldsItem,
    MediaCardProps,
    MediaGridApi,
    MediaGridApiInstance,
    MediaProps,
    MediaSlotProps,
    MediaSlots,
    MuiOption,
    MultimediaGridProps,
    OnAddApi,
    Option,
    Range,
    RangeDefinition,
    RangesOption,
    RangesRange,
    RingDataGridProps,
    RingDrawer,
    RingDrawerProps,
    RingGridInitialState,
    RingLucideIcon,
    RingLucideIconColor,
    RingLucideIconProps,
    SimpleTreeProps,
    SpacerItemProps,
    DataTreeProps,
    TreeQueryClient,
    UncontrolledComments2Props,
    useActiveCardChange,
    useGridApiRef,
    VariantType,
    WithItemDataTestId,
    Avatar,
    AvatarGroup,
    AvatarGroupProps,
    AvatarProps,
    AvatarSize,
    getStringColor,
    getStringColorTone,
    StringColor,
    StringColorTone,
    stringColorNeutralTone,
    stringColorTones,
    NavigationMenu,
    NavigationMenuGroup,
    NavigationMenuGroupProps,
    NavigationMenuItem,
    NavigationMenuItemProps,
    NavigationMenuProps,
} from '../../src/index.js';

// A type a public prop is declared with has to be importable from the package entry: `exports` leaves a consumer
// no other path to it. Dropping one of these from the entry fails the import above.
describe('types of public props are exported from the package entry', () => {
    it('FilterChip types the filter chips of RingDataGrid and MultimediaGrid', () => {
        expectTypeOf<NonNullable<RingDataGridProps['filterChips']>['chips']>().toEqualTypeOf<FilterChip[]>();
        expectTypeOf<NonNullable<MultimediaGridProps['filterChips']>['chips']>().toEqualTypeOf<FilterChip[]>();
    });

    it('BottomBarSlotProps types the DataView bottom slot', () => {
        expectTypeOf<NonNullable<DataViewProps['slotProps']>['bottom']>().toEqualTypeOf<
            BottomBarSlotProps | undefined
        >();
    });

    it('BottomBarApiRef types the grid API handed to the bottom bar onClick', () => {
        expectTypeOf<Parameters<NonNullable<BottomBarSlotProps['onClick']>>[1]>().toEqualTypeOf<BottomBarApiRef>();
    });

    it('MediaGridApi types the MultimediaGrid apiRef and narrows BottomBarApiRef', () => {
        expectTypeOf<ReturnType<typeof useGridApiRef>>().toEqualTypeOf<MediaGridApi>();
        expectTypeOf<MultimediaGridProps['apiRef']>().toEqualTypeOf<MediaGridApi | undefined>();
        expectTypeOf<MediaGridApi>().toExtend<BottomBarApiRef>();
    });

    it('FileUploaderRejection types the onFilesRejected callback, with FileUploaderRejectionReason as its reason', () => {
        expectTypeOf<Parameters<NonNullable<FileUploaderProps['onFilesRejected']>>[0]>().toEqualTypeOf<
            FileUploaderRejection[]
        >();
        expectTypeOf<FileUploaderRejection['reason']>().toEqualTypeOf<FileUploaderRejectionReason>();
    });

    it('every exported component has its props type exported', () => {
        expectTypeOf<Parameters<typeof RingDrawer>[0]>().toEqualTypeOf<RingDrawerProps>();
        expectTypeOf<ComponentProps<typeof RingLucideIcon>>().toExtend<RingLucideIconProps>();
        expectTypeOf<RingLucideIconProps['color']>().toEqualTypeOf<RingLucideIconColor | undefined>();
    });
});

describe('tree queryClient prop', () => {
    it('TreeQueryClient accepts a TanStack Query QueryClient without the package root importing its types', () => {
        expectTypeOf<QueryClient>().toExtend<TreeQueryClient>();
        expectTypeOf<SimpleTreeProps['queryClient']>().toEqualTypeOf<TreeQueryClient | undefined>();
        expectTypeOf<DataTreeProps['queryClient']>().toEqualTypeOf<TreeQueryClient | undefined>();
    });
});

// Types a consumer builds or annotates separately — list items, labels, callback arguments, slots, API handles — are
// exported from the entry, so a declaration like `const fields: MediaCardFieldsItem[] = …` compiles.
describe('types of public props are exported from the package entry (2.0.0)', () => {
    it('shared bases of every props type', () => {
        expectTypeOf<AlertProps>().toExtend<CommonComponentProps>();
        expectTypeOf<ActionBoxItem>().toExtend<WithItemDataTestId>();
        expectTypeOf<ContentListProps['getItemDataTestId']>().toEqualTypeOf<
            GetItemDataTestId<InputDataProps> | undefined
        >();
    });

    it('list items and labels', () => {
        expectTypeOf<AlertProps['action']>().toEqualTypeOf<AlertAction | undefined>();
        expectTypeOf<MediaCardProps['fields']>().toEqualTypeOf<MediaCardFieldsItem[] | undefined>();
        expectTypeOf<OnAddApi['addComment']>().toEqualTypeOf<(comment: CommentProps) => void>();
        expectTypeOf<FileUploaderProps['labels']>().toEqualTypeOf<FileUploaderLabels>();
        expectTypeOf<FeatureTooltipProps['actions']>().toEqualTypeOf<FeatureTooltipActions>();
        expectTypeOf<RingDataGridProps['initialState']>().toEqualTypeOf<RingGridInitialState | undefined>();
        expectTypeOf<MultimediaGridProps['labels']>().toEqualTypeOf<DataToolbarLabels | undefined>();
        expectTypeOf<MultimediaGridProps['hasMore']>().toEqualTypeOf<InfiniteScrollOptions['hasMore']>();
    });

    it('argument types of public functions', () => {
        expectTypeOf<Parameters<typeof createSpacerItem>[0]>().toEqualTypeOf<SpacerItemProps>();
        expectTypeOf<CommonTreeViewProps['variant']>().toEqualTypeOf<VariantType>();
    });

    it('one BulkOperationAction shape for RingDataGrid and MultimediaGrid', () => {
        expectTypeOf<MultimediaGridProps['bulkActions']>().toEqualTypeOf<BulkOperationAction[] | undefined>();
        expectTypeOf<RingDataGridProps['bulkActions']>().toEqualTypeOf<BulkOperationAction[] | undefined>();
    });

    it('slots of Media and Detail', () => {
        expectTypeOf<MediaProps['slots']>().toEqualTypeOf<MediaSlots | undefined>();
        expectTypeOf<MediaProps['slotProps']>().toEqualTypeOf<MediaSlotProps | undefined>();
        expectTypeOf<MediaProps['bottomTooltips']>().toEqualTypeOf<MediaBottomTooltipProps[] | undefined>();
        expectTypeOf<DetailMediaBaseProps['bottomIcons']>().toEqualTypeOf<DetailMediaBottomIcon[] | undefined>();
    });

    it('grid API handles', () => {
        expectTypeOf<MediaGridApi['current']>().toEqualTypeOf<MediaGridApiInstance | null>();
        expectTypeOf<Parameters<typeof useActiveCardChange>[1]>().toEqualTypeOf<
            (params: ActiveCardChangeParams) => void
        >();
        expectTypeOf<BottomBarApiRef>().toEqualTypeOf<BottomBarContextState['apiRef']>();
    });

    it('generic names are deprecated aliases of the prefixed ones', () => {
        expectTypeOf<Option>().toEqualTypeOf<RangesOption>();
        expectTypeOf<Range>().toEqualTypeOf<RangesRange>();
        expectTypeOf<RangeDefinition['rangeOptions']>().toEqualTypeOf<RangesOption[] | undefined>();
        expectTypeOf<MuiOption>().toEqualTypeOf<AutocompleteOption>();
    });
});

describe('Avatar, AvatarGroup and the string colour helper', () => {
    it('every avatar component has its props type exported', () => {
        expectTypeOf<Parameters<typeof Avatar>[0]>().toEqualTypeOf<AvatarProps>();
        expectTypeOf<Parameters<typeof AvatarGroup>[0]>().toEqualTypeOf<AvatarGroupProps>();
        expectTypeOf<AvatarSize>().toEqualTypeOf<'small' | 'medium' | 'large'>();
        expectTypeOf<AvatarProps['size']>().toEqualTypeOf<AvatarSize | undefined>();
        expectTypeOf<AvatarGroupProps['size']>().toEqualTypeOf<AvatarSize | undefined>();
        expectTypeOf<AvatarGroupProps['surplusAriaLabel']>().toEqualTypeOf<((count: number) => string) | undefined>();
    });

    it('getStringColor gives a StringColor of one StringColorTone', () => {
        expectTypeOf<Parameters<typeof getStringColor>[0]>().toEqualTypeOf<string>();
        expectTypeOf<ReturnType<typeof getStringColor>>().toEqualTypeOf<StringColor>();
        expectTypeOf<StringColor['tone']>().toEqualTypeOf<StringColorTone>();
        expectTypeOf<ReturnType<typeof getStringColorTone>>().toEqualTypeOf<StringColorTone>();
        expectTypeOf<
            (typeof stringColorTones)[number] | typeof stringColorNeutralTone
        >().toEqualTypeOf<StringColorTone>();
    });

    it('StringColorTone is the 20 tones of the hash and the neutral stone, nothing wider', () => {
        expectTypeOf<StringColorTone>().toEqualTypeOf<
            | 'berry'
            | 'blush'
            | 'brick'
            | 'coral'
            | 'fern'
            | 'indigo'
            | 'lavender'
            | 'lemon'
            | 'mint'
            | 'ocean'
            | 'olive'
            | 'orchid'
            | 'peach'
            | 'plum'
            | 'ruby'
            | 'sage'
            | 'sand'
            | 'sky'
            | 'stone'
            | 'teal'
            | 'violet'
        >();
        expectTypeOf<typeof stringColorNeutralTone>().toEqualTypeOf<'stone'>();
    });
});

// Shaped like a router's link: a component with a required prop of its own, which the item has to take once the
// link is passed as `component`.
type RouterLinkComponent = ForwardRefExoticComponent<
    AnchorHTMLAttributes<HTMLAnchorElement> & { to: string } & RefAttributes<HTMLAnchorElement>
>;

// The tests below call the item the way JSX does, so the compiler picks the overload and infers `component` as it
// does in a consumer's code. The calls never run: Vitest does not collect this file.
declare const Item: typeof NavigationMenuItem;
declare const RouterLink: RouterLinkComponent;

describe('NavigationMenu, NavigationMenuGroup and NavigationMenuItem', () => {
    it('every menu component has its props type exported', () => {
        expectTypeOf<Parameters<typeof NavigationMenu>[0]>().toEqualTypeOf<NavigationMenuProps>();
        expectTypeOf<Parameters<typeof NavigationMenuGroup>[0]>().toEqualTypeOf<NavigationMenuGroupProps>();
        expectTypeOf<NavigationMenuProps['ariaLabel']>().toEqualTypeOf<string | undefined>();
        expectTypeOf<NavigationMenuGroupProps['label']>().toEqualTypeOf<ReactNode>();
    });

    it('an item takes its own props next to those of ListItemButton', () => {
        expectTypeOf<NavigationMenuItemProps['selected']>().toEqualTypeOf<boolean | undefined>();
        expectTypeOf<NavigationMenuItemProps['startIcon']>().toEqualTypeOf<ReactNode>();
        expectTypeOf<NavigationMenuItemProps['endAdornment']>().toEqualTypeOf<ReactNode>();
        expectTypeOf<NavigationMenuItemProps>().toHaveProperty('onClick');
        expectTypeOf<NavigationMenuItemProps>().toHaveProperty('disabled');
    });

    it('an item with href is a link and takes the attributes of an anchor', () => {
        Item({ href: 'https://example.com', target: '_blank', rel: 'noopener noreferrer', children: 'Help' });
    });

    it('an item with a router link as component takes, and requires, the props of that link', () => {
        expectTypeOf<NavigationMenuItemProps<RouterLinkComponent>['to']>().toEqualTypeOf<string>();
        Item({ component: RouterLink, to: '/users', children: 'Users' });
        // @ts-expect-error -- the link's own `to` is required
        Item({ component: RouterLink, children: 'Users' });
    });

    it('an item without component or href takes no props of a link', () => {
        // @ts-expect-error -- `to` belongs to a router link
        Item({ to: '/users', children: 'Users' });
        // @ts-expect-error -- `target` belongs to an anchor, which only `href` makes the item
        Item({ target: '_blank', children: 'Users' });
    });
});

// Called the way JSX calls the component, so the compiler picks one of its overloads.
declare const Comments2Component: typeof Comments2;
declare const onAdd: Comments2OnAddType;
declare const onUpdate: Comments2OnUpdateType;
declare const onDelete: Comments2OnDeleteType;

describe('Comments2', () => {
    it('holds the comments itself or takes them from comments, never both', () => {
        Comments2Component({ comments: [] });
        Comments2Component({ initialComments: [] });
        Comments2Component({});
        // @ts-expect-error -- `comments` and `initialComments` are two different modes
        Comments2Component({ comments: [], initialComments: [] });
    });

    it('takes props typed as the whole union, as a wrapper passes them on', () => {
        const uncontrolled: AnyComments2Props = { initialComments: [] };
        const controlled: AnyComments2Props = { comments: [] };

        Comments2Component(uncontrolled);
        Comments2Component(controlled);
        // @ts-expect-error -- `comments` and `initialComments` are two different modes
        const both: AnyComments2Props = { comments: [], initialComments: [] };

        Comments2Component(both);
    });

    it('Comments2Props holds the props of the uncontrolled mode and can be extended by an interface', () => {
        interface WrapperProps extends Comments2Props {
            title: string;
        }

        const props: WrapperProps = { title: '', initialComments: [], labels: { placeholder: '' }, onAdd };

        Comments2Component(props);
        // @ts-expect-error -- `comments` belongs to ControlledComments2Props
        const controlled: Comments2Props = { comments: [] };

        Comments2Component(controlled);
    });

    it('every label is optional', () => {
        const labels: Comments2Labels = { placeholder: '', editing: '', modified: '', cancel: '', add: '', update: '' };

        expectTypeOf<Comments2Props['labels']>().toEqualTypeOf<Partial<Comments2Labels> | undefined>();
        Comments2Component({ labels, initialComments: [] });
    });

    it('Comments2Labels holds the texts of the buttons, Comments2ActionsLabels', () => {
        expectTypeOf<Comments2ActionsLabels>().toEqualTypeOf<{ cancel: string; add: string; update: string }>();
        expectTypeOf<Comments2Labels>().toExtend<Comments2ActionsLabels>();
    });

    it('without comments, a callback gets the id of the comment and an api', () => {
        expectTypeOf<Comments2CommentIdProp>().toEqualTypeOf<string | number | null>();
        expectTypeOf<Parameters<Comments2OnAddType>[1]>().toEqualTypeOf<Comments2OnAddApi>();
        expectTypeOf<Parameters<Comments2OnUpdateType>[0]>().toEqualTypeOf<Comments2CommentIdProp>();
        expectTypeOf<Parameters<Comments2OnUpdateType>[2]>().toEqualTypeOf<Comments2OnUpdateApi>();
        expectTypeOf<Parameters<Comments2OnDeleteType>[0]>().toEqualTypeOf<Comments2CommentIdProp>();
        expectTypeOf<Parameters<Comments2OnDeleteType>[1]>().toEqualTypeOf<Comments2OnDeleteApi>();
    });

    it('an api ends the request with its result or with an error message', () => {
        expectTypeOf<Comments2OnAddApi>().toEqualTypeOf<{
            addComment: (comment: Comments2CommentProps) => void;
            setError: (errorMessage: string) => void;
        }>();
        expectTypeOf<Comments2OnUpdateApi>().toEqualTypeOf<{
            updateComment: (updatedData: Partial<Comments2CommentProps>) => void;
            setError: (errorMessage: string) => void;
        }>();
        expectTypeOf<Comments2OnDeleteApi>().toEqualTypeOf<{
            deleteComment: () => void;
            setError: (errorMessage: string) => void;
        }>();
    });

    it('with comments, the callbacks get only what the user did and may return anything', () => {
        expectTypeOf<ControlledComments2Props['onAdd']>().toEqualTypeOf<((text: string) => void) | undefined>();
        expectTypeOf<ControlledComments2Props['onResolve']>().toEqualTypeOf<
            ((id: Comments2CommentProps['id']) => void) | undefined
        >();
        Comments2Component({
            comments: [],
            onAdd: (text: string): Promise<string> => Promise.resolve(text),
            onUpdate: (): void => undefined,
            onDelete: (): void => undefined,
            onResolve: (): void => undefined,
            onReopen: (): void => undefined,
            isAdding: true,
            addErrorMessage: 'Error',
        });
    });

    it('with comments, takes no callback that expects an api', () => {
        // @ts-expect-error -- `onAdd` with an api belongs to `initialComments`
        Comments2Component({ comments: [], onAdd });
        // @ts-expect-error -- `onUpdate` with an api belongs to `initialComments`
        Comments2Component({ comments: [], onUpdate });
        // @ts-expect-error -- `onDelete` with an api belongs to `initialComments`
        Comments2Component({ comments: [], onDelete });
    });

    it('without comments, takes the callbacks with an api and nothing of the controlled mode', () => {
        Comments2Component({ initialComments: [], onAdd, onUpdate, onDelete });
        Comments2Component({ onAdd, onUpdate, onDelete });
        // @ts-expect-error -- resolving needs `comments`
        Comments2Component({ initialComments: [], onResolve: (): void => undefined });
        // @ts-expect-error -- reopening needs `comments`
        Comments2Component({ onReopen: (): void => undefined });
        // @ts-expect-error -- `isAdding` needs `comments`
        Comments2Component({ initialComments: [], isAdding: true });
        // @ts-expect-error -- an `onAdd` without an api needs `comments`
        Comments2Component({ initialComments: [], onAdd: (): void => undefined });
    });

    it('a comment carries the state of its request', () => {
        expectTypeOf<Comments2CommentProps['isPending']>().toEqualTypeOf<boolean | undefined>();
        expectTypeOf<Comments2CommentProps['errorMessage']>().toEqualTypeOf<string | undefined>();
    });

    it('both modes share Comments2BaseProps, with the accessible names in Comments2AriaLabels', () => {
        expectTypeOf<ControlledComments2Props>().toExtend<Comments2BaseProps>();
        expectTypeOf<Comments2Props>().toExtend<Comments2BaseProps>();
        expectTypeOf<Comments2BaseProps['ariaLabels']>().toEqualTypeOf<Comments2AriaLabels | undefined>();
        expectTypeOf<Comments2AriaLabels['moreActions']>().toEqualTypeOf<string | undefined>();
    });

    it('UncontrolledComments2Props is another name for Comments2Props', () => {
        expectTypeOf<UncontrolledComments2Props>().toEqualTypeOf<Comments2Props>();
    });
});

type RingCommentsSlotStyleFunction = Extract<RingCommentsSlotStyle, (...args: never[]) => unknown>;

// The theme types Comments2 reads its look from, as `@ringpublishing/mui-theme` publishes them.
describe('theme slot RingComments', () => {
    it('theme.ringComponents.RingComments holds a style for each slot of Comments2', () => {
        expectTypeOf<Theme['ringComponents']['RingComments']>().toEqualTypeOf<RingCommentsStyles | undefined>();
        expectTypeOf<RingCommentsStyles>().toEqualTypeOf<
            Partial<Record<RingCommentsClassKey, RingCommentsSlotStyle>>
        >();
    });

    it('a slot style is a style object, or a function of the owner state and the theme that returns one', () => {
        expectTypeOf<CSSObject>().toExtend<RingCommentsSlotStyle>();
        expectTypeOf<RingCommentsSlotStyleFunction>()
            .parameter(0)
            .toEqualTypeOf<{ ownerState: RingCommentsOwnerState; theme: Theme }>();
        expectTypeOf<RingCommentsSlotStyleFunction>().returns.toEqualTypeOf<CSSObject>();
    });
});

declare const headerRef: Ref<HTMLDivElement>;

describe('Accordion slotProps', () => {
    it('takes the slot props of MUI and summary, with the ref and the data-testid of the header', () => {
        const slotProps: AccordionSlotProps = {
            summary: { ref: headerRef, 'data-testid': 'header' },
            transition: { unmountOnExit: true },
        };

        expectTypeOf(slotProps).toExtend<AccordionProps['slotProps']>();
        expectTypeOf<AccordionProps['slotProps']>().toEqualTypeOf<AccordionSlotProps | undefined>();
        expectTypeOf<AccordionSummarySlotProps['ref']>().toEqualTypeOf<Ref<HTMLDivElement> | undefined>();
        expectTypeOf<AccordionSummarySlotProps['data-testid']>().toEqualTypeOf<string | undefined>();
    });

    it('summary takes no other prop of the header', () => {
        // @ts-expect-error -- `summary` holds only the ref and the data-testid
        const slotProps: AccordionSlotProps = { summary: { onClick: (): void => undefined } };

        expectTypeOf(slotProps).toExtend<AccordionSlotProps>();
    });
});
