import { CalendarIcon, MapPinIcon } from "lucide-react";
import { TOPIC_LABEL, type EventReport } from "@/lib/admin/reports";

/** What was reported, with how many people said so. */
export function TopicLabels({ reports }: { reports: EventReport[] }) {
    return (
        <span className="flex flex-wrap gap-1.5">
            {(["venue", "event"] as const).map((topic) => {
                const count = reports.filter((report) => report.topic === topic).length;
                if (count === 0) return null;
                const Icon = topic === "venue" ? MapPinIcon : CalendarIcon;
                return (
                    <span
                        key={topic}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${topic === "venue" ? "bg-amber-100 text-amber-900" : "bg-sky-100 text-sky-900"}`}
                    >
                        <Icon className="size-3" />
                        {TOPIC_LABEL[topic]}
                        {count > 1 ? <span className="tabular-nums">({count} ครั้ง)</span> : null}
                    </span>
                );
            })}
        </span>
    );
}
