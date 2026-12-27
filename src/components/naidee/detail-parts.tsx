/** Icon and text line of an event or food place detail. */
export function InfoRow({
	icon,
	children,
}: {
	icon: React.ReactNode;
	children: React.ReactNode;
}) {
	return (
		<div className="flex items-start gap-3 py-1">
			<span
				className="mt-0.5 shrink-0"
				style={{ color: "var(--primary)" }}
			>
				{icon}
			</span>
			<div className="text-[15px] leading-relaxed">{children}</div>
		</div>
	);
}

// lucide-react doesn't ship an Instagram glyph — inlined to match its icon conventions (stroke, size-*).
export function InstagramIcon({ className }: { className?: string }) {
	return (
		<svg
			className={className}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<rect width="20" height="20" x="2" y="2" rx="5" />
			<path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
			<line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
		</svg>
	);
}
