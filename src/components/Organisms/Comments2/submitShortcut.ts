import type React from 'react';

/** Cmd+Enter (macOS) or Ctrl+Enter (other systems) in a field: it saves, like the field's submit button. */
export function isSubmitShortcut(event: React.KeyboardEvent): boolean {
    return event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing;
}
