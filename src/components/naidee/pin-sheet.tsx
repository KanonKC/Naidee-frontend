"use client";

import {
	forwardRef,
	useEffect,
	useImperativeHandle,
	useRef,
	useState,
} from "react";
import { CheckIcon, ChevronDownIcon, XIcon } from "lucide-react";

const HALF_TOP = 40;
const FULL_TOP = 0;
const HIDDEN_TOP = 100;
const CLOSE_THRESHOLD = HALF_TOP + 14;

/** A row of the picker, for a pin that stands for several things. */
export interface PinSheetItem {
	id: string;
	title: string;
	/** Second line of the row in the open picker. */
	subtitle: string | null;
	/** Small line above the title while the picker is closed. */
	placeName: string;
	imageUrl: string | null;
}

/** Controls the detail has to place over its picture. */
export interface PinSheetControls {
	dragHandle: React.ReactNode;
	topRightAction: React.ReactNode;
}

interface PinSheetProps {
	/** Another value means another pin, so the sheet starts over. */
	groupId: string;
	label: string;
	items: PinSheetItem[];
	initialItemId?: string | null;
	renderDetail: (itemId: string, controls: PinSheetControls) => React.ReactNode;
	/** Another item of the pin was picked. */
	onItemChange?: (itemId: string) => void;
	/** The sheet has started to slide away. onClose follows when it is gone. */
	onCloseStart?: () => void;
	onClose: () => void;
	onTopChange?: (top: number) => void;
}

export interface PinSheetHandle {
	requestClose: () => void;
}

export const PinSheet = forwardRef<
	PinSheetHandle,
	PinSheetProps
>(function PinSheet(
	{ groupId, label, items, initialItemId, renderDetail, onItemChange, onCloseStart, onClose, onTopChange },
	ref,
) {
	const [expanded, setExpanded] = useState(false);
	const [dragTop, setDragTop] = useState<number | null>(null);
	const [entered, setEntered] = useState(false);
	const [closing, setClosing] = useState(false);
	const [activeItemId, setActiveItemId] = useState(
		initialItemId ?? items[0]?.id ?? null,
	);
	const [renderedGroupId, setRenderedGroupId] = useState(groupId);
	const [pickerOpen, setPickerOpen] = useState(false);
	const dragState = useRef<{ startY: number; startTop: number } | null>(null);

	if (groupId !== renderedGroupId) {
		setRenderedGroupId(groupId);
		setActiveItemId(initialItemId ?? items[0]?.id ?? null);
		setExpanded(false);
		setClosing(false);
		setPickerOpen(false);
	}

	useEffect(() => {
		const id = requestAnimationFrame(() => setEntered(true));
		return () => cancelAnimationFrame(id);
	}, []);

	const restTop = closing
		? HIDDEN_TOP
		: entered
			? expanded
				? FULL_TOP
				: HALF_TOP
			: HIDDEN_TOP;
	const top = dragTop ?? restTop;
	const dragging = dragTop != null;
	const activeItem = items.find((item) => item.id === activeItemId) ?? items[0];

	useEffect(() => {
		onTopChange?.(top);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [top]);

	useEffect(() => {
		return () => onTopChange?.(HIDDEN_TOP);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	function requestClose() {
		setDragTop(null);
		setClosing(true);
		onCloseStart?.();
		window.setTimeout(onClose, 300);
	}

	useImperativeHandle(ref, () => ({ requestClose }));

	function onPointerDown(e: React.PointerEvent) {
		(e.currentTarget as Element).setPointerCapture(e.pointerId);
		dragState.current = {
			startY: e.clientY,
			startTop: expanded ? FULL_TOP : HALF_TOP,
		};
	}

	function onPointerMove(e: React.PointerEvent) {
		if (!dragState.current) return;
		const vh = window.innerHeight;
		const deltaPercent =
			((e.clientY - dragState.current.startY) / vh) * 100;
		const next = Math.min(
			100,
			Math.max(FULL_TOP, dragState.current.startTop + deltaPercent),
		);
		setDragTop(next);
	}

	function onPointerUp() {
		if (!dragState.current) return;
		const current = dragTop ?? restTop;
		dragState.current = null;
		setDragTop(null);
		if (current >= CLOSE_THRESHOLD) {
			setClosing(true);
			onCloseStart?.();
			window.setTimeout(onClose, 300);
		} else if (current < HALF_TOP / 2) {
			setExpanded(true);
		} else {
			setExpanded(false);
		}
	}

	if (!activeItem) return null;

	return (
		<div
			role="dialog"
			aria-label={label}
			className="absolute right-0 bottom-0 left-0 z-40 flex flex-col overflow-hidden rounded-t-[24px] bg-background shadow-[var(--shadow-sheet)] lg:hidden"
			style={{
				top: `${top}%`,
				transition: dragging
					? "none"
					: "top 280ms cubic-bezier(0.32,0.72,0,1)",
			}}
			onTransitionEnd={(e) => {
				if (e.propertyName === "top" && closing) onClose();
			}}
		>
			{items.length > 1 && (
				<div className="relative z-10 shrink-0 px-2 pt-2 pb-1">
					<button
						type="button"
						onClick={() => setPickerOpen((v) => !v)}
						className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors duration-150 ease-out"
					>
						<PickerThumb item={activeItem} />
						<span className="min-w-0 flex-1">
							<span className="block truncate text-[12px] font-medium ">
								{activeItem.placeName}
							</span>
							<span className="block truncate text-[13px] font-bold">
								{activeItem.title}
							</span>
						</span>
						<ChevronDownIcon
							className="size-4 shrink-0 transition-transform duration-200 ease-out"
							style={{
								transform: pickerOpen
									? "rotate(180deg)"
									: "rotate(0deg)",
							}}
						/>
					</button>
					<div
						className="no-scrollbar absolute inset-x-2 top-full flex max-h-[192px] flex-col gap-1 overflow-y-auto rounded-sm bg-card p-1.5 shadow-[var(--shadow-float)] origin-top"
						style={{
							opacity: pickerOpen ? 1 : 0,
							transform: pickerOpen
								? "scale(1) translateY(4px)"
								: "scale(0.96) translateY(-4px)",
							pointerEvents: pickerOpen ? "auto" : "none",
							transition:
								"opacity 180ms ease-out, transform 180ms ease-out",
						}}
					>
						{items.map((item) => {
							const selected = item.id === activeItem.id;
							return (
								<PickerRow
									key={item.id}
									item={item}
									selected={selected}
									onClick={() => {
										setActiveItemId(item.id);
										onItemChange?.(item.id);
										setPickerOpen(false);
									}}
								/>
							);
						})}
					</div>
				</div>
			)}
			<div className="flex-1 overflow-y-auto">
				{renderDetail(activeItem.id, {
					dragHandle: (
						<div
							className="absolute inset-x-0 top-0 flex h-10 cursor-grab touch-none justify-center pt-2.5 active:cursor-grabbing"
							onPointerDown={onPointerDown}
							onPointerMove={onPointerMove}
							onPointerUp={onPointerUp}
							onPointerCancel={onPointerUp}
						>
							<div className="h-1.5 w-10 rounded-full bg-white/75" />
						</div>
					),
					topRightAction: (
						<button
							type="button"
							onClick={requestClose}
							aria-label="ปิด"
							className="flex size-11 items-center justify-center rounded-full bg-white/92 shadow-[var(--shadow-float)]"
						>
							<XIcon className="size-5" />
						</button>
					),
				})}
			</div>
		</div>
	);
});

function PickerThumb({ item }: { item: PinSheetItem }) {
	return (
		<span className="relative size-9 shrink-0 overflow-hidden rounded-full bg-[var(--muted)]">
			{item.imageUrl && (
				// eslint-disable-next-line @next/next/no-img-element
				<img
					src={item.imageUrl}
					alt=""
					className="absolute inset-0 h-full w-full object-cover"
				/>
			)}
		</span>
	);
}

function PickerRow({
	item,
	selected,
	onClick,
}: {
	item: PinSheetItem;
	selected: boolean;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="flex items-center gap-2.5 rounded-sm px-2 py-1.5 text-left transition-colors duration-150 ease-out"
			style={{
				background: selected
					? "var(--naidee-orange-100)"
					: "transparent",
				color: "var(--foreground)",
			}}
		>
			<PickerThumb item={item} />
			<span className="min-w-0 flex-1">
				<span className="block truncate text-[13px] font-bold">
					{item.title}
				</span>
				<span
					className="block truncate text-[13px] font-medium"
					style={{ color: "var(--naidee-stone-500)" }}
				>
					{item.subtitle}
				</span>
			</span>
			{selected && (
				<CheckIcon
					className="size-4 shrink-0"
					style={{ color: "var(--primary)" }}
				/>
			)}
		</button>
	);
}
