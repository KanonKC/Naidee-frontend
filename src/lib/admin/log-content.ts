/** One log field, ready to show: the text as it was logged, plus an indented copy when it holds JSON. */
export interface LogContent {
    raw: string;
    /** null when the field is not a JSON object or array. */
    pretty: string | null;
}

// Models sometimes wrap their JSON answer in a Markdown code fence.
const FENCE = /^```[a-z]*\s*\n([\s\S]*?)\n?\s*```$/i;

export function toLogContent(value: unknown): LogContent {
    if (typeof value !== "string") {
        const raw = JSON.stringify(value) ?? "null";
        return { raw, pretty: isContainer(value) ? JSON.stringify(value, null, 2) : null };
    }

    const trimmed = value.trim();
    const candidate = FENCE.exec(trimmed)?.[1].trim() ?? trimmed;
    // Skip the parse for plain text. A bare number or word is not worth a JSON view.
    if (!candidate.startsWith("{") && !candidate.startsWith("[")) return { raw: value, pretty: null };
    try {
        return { raw: value, pretty: JSON.stringify(JSON.parse(candidate), null, 2) };
    } catch {
        return { raw: value, pretty: null };
    }
}

function isContainer(value: unknown): boolean {
    return typeof value === "object" && value !== null;
}
