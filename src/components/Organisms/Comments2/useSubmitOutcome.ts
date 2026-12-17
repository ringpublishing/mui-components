import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Follows a submit through the props that report its progress. Call the returned function together with the
 * callback: while `isPending` is true, nothing happens; once it is false, `onSettled` is called with whether the field
 * can close, that is without an `errorMessage`, and whether `isPending` confirmed the outcome. When the callback changed neither of them, this waits for one timer:
 * TanStack Query reports a started mutation in a `setTimeout` of its own, set before this one.
 */
export function useSubmitOutcome(
    isPending: boolean,
    errorMessage: string | undefined,
    onSettled: (isSuccess: boolean, isConfirmed: boolean) => void,
): () => void {
    const onSettledRef = useRef(onSettled);
    const hasBeenPendingRef = useRef(false);
    const submittedErrorRef = useRef<string | undefined>(undefined);

    const [isAwaiting, setIsAwaiting] = useState(false);

    const markSubmitted = useCallback((): void => {
        hasBeenPendingRef.current = false;
        submittedErrorRef.current = errorMessage;
        setIsAwaiting(true);
    }, [errorMessage]);

    useEffect(() => {
        onSettledRef.current = onSettled;
    });

    useEffect(() => {
        if (!isAwaiting) {
            return undefined;
        }

        if (isPending) {
            hasBeenPendingRef.current = true;

            return undefined;
        }

        function settle(): void {
            setIsAwaiting(false);
            onSettledRef.current(!errorMessage, hasBeenPendingRef.current);
        }

        // An error from before the submit says nothing about it yet.
        const isNewError = Boolean(errorMessage) && errorMessage !== submittedErrorRef.current;

        if (hasBeenPendingRef.current || isNewError) {
            settle();

            return undefined;
        }

        const timer = setTimeout(settle);

        return (): void => clearTimeout(timer);
    }, [isAwaiting, isPending, errorMessage]);

    return markSubmitted;
}
