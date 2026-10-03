export type Activity = "waiting" | "error" | "retry" | "busy" | "done" | "scheduled" | "idle";
export type Status = "idle" | "busy" | "retry" | "offline";
export interface ActivityInput {
    status?: Status;
    blocked?: boolean;
    errored?: boolean;
    finished?: boolean;
    scheduled?: boolean;
    disconnected?: boolean;
}
export declare function activity(input: ActivityInput): Activity;
export declare function activities(input: {
    parents: ReadonlyMap<string, string>;
    statuses: Record<string, {
        type: Status;
    }>;
    outcomes: Record<string, {
        reason: string;
        seen?: boolean;
    } | undefined>;
    blocked: Iterable<string>;
    submitting?: Iterable<string>;
    suggested?: Iterable<string>;
    scheduled?: Iterable<string>;
    disconnected: boolean;
}): Record<string, Activity>;
export declare function blockedSessionIds(permissions: ReadonlyArray<{
    sessionID: string;
}>, questions: ReadonlyArray<{
    sessionID: string;
    blocking?: boolean;
}>): string[];
export declare function running(state: Activity): boolean;
export declare function score(state: Activity): number;
export declare function isActivity(value: unknown): value is Activity;
export declare function strongest(states: Activity[]): Activity;
export declare function label(state: Activity): string;
export declare function description(state: Activity): string;
