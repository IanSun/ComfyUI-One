import type { BaseUIChangeEventDetails, BaseUIEvent, BaseUIGenericEventDetails } from "@base-ui/react";
import type { ReasonToEvent } from "@base-ui/react/internals/createBaseUIEventDetails";
import type { BaseUIComponentProps } from "@base-ui/react/internals/types";
import type { PlainColorObject } from "colorjs.io";
import type {
	ClipboardEvent,
	ComponentProps,
	CSSProperties,
	Dispatch,
	FocusEvent,
	FunctionComponent,
	KeyboardEvent,
	MouseEvent,
	PointerEvent,
	RefObject,
	SetStateAction,
	SyntheticEvent,
	TouchEvent,
} from "react";

import {
	Dialog as DialogPrimitive,
	Field as FieldPrimitive,
	Input as InputPrimitive,
	mergeProps,
	NumberField as NumberFieldPrimitive,
} from "@base-ui/react";
import { createChangeEventDetails, createGenericEventDetails } from "@base-ui/react/internals/createBaseUIEventDetails";
import { fieldValidityMapping } from "@base-ui/react/internals/field-constants/constants";
import { useFieldRootContext } from "@base-ui/react/internals/field-root-context/FieldRootContext";
import { REASONS } from "@base-ui/react/internals/reasons";
import { useRenderElement } from "@base-ui/react/internals/useRenderElement";
import { useControlled } from "@base-ui/utils/useControlled";
import { useIsoLayoutEffect } from "@base-ui/utils/useIsoLayoutEffect";
import { useStableCallback } from "@base-ui/utils/useStableCallback";
import { useValueAsRef } from "@base-ui/utils/useValueAsRef";
import { useDrag } from "@use-gesture/react";
import {
	clone as clone_color,
	ColorSpace,
	equals as equal_color,
	getColor as get_color,
	get as get_color_prop,
	HSV,
	serialize as serialize_color,
	set as set_color_prop,
	sRGB,
	to as to_color,
} from "colorjs.io/fn";
import { PipetteIcon, XIcon } from "lucide-react";
import { createContext, memo, use, useCallback, useMemo, useRef, useState } from "react";

interface ChangeEventCustomProperties {
	direction?: Direction | undefined;
}

interface ColorAreaState extends FieldPrimitive.Root.State {
	disabled: boolean;
	dragging: boolean;
	readOnly: boolean;
	required: boolean;
	scrubbing: boolean;
	value: null | PlainColorObject;
}

type ColorFieldRootChangeEventDetails = BaseUIChangeEventDetails<ColorFieldRootChangeEventReason, ChangeEventCustomProperties>;

type ColorFieldRootChangeEventReason = {} & (
	| typeof REASONS.inputBlur
	| typeof REASONS.inputChange
	| typeof REASONS.inputClear
	| typeof REASONS.inputPaste
	| typeof REASONS.keyboard
	| typeof REASONS.none
	| typeof REASONS.scrub
);

type ColorFieldRootCommitEventDetails = BaseUIGenericEventDetails<ColorFieldRootCommitEventReason>;

type ColorFieldRootCommitEventReason = {} & (
	| typeof REASONS.inputBlur
	| typeof REASONS.inputClear
	| typeof REASONS.keyboard
	| typeof REASONS.none
	| typeof REASONS.scrub
);

interface ColorFieldRootContextValue {
	allowInputSyncRef: RefObject<boolean>;
	hasPendingCommitRef: RefObject<boolean>;
	incrementValue: (params: IncrementValueParameters) => boolean;
	lastChangedValueRef: RefObject<null | PlainColorObject>;
	onValueCommitted: (value: null | PlainColorObject, eventDetails: ColorFieldRootCommitEventDetails) => void;
	setIsScrubbing: Dispatch<SetStateAction<boolean>>;
	setValue: (value: null | PlainColorObject, details: ColorFieldRootChangeEventDetails) => boolean;
	state: ColorFieldRootState;
	valueRef: RefObject<null | PlainColorObject>;
}

interface ColorFieldRootProps extends Omit<BaseUIComponentProps<"div", ColorFieldRootState>, "onChange"> {
	defaultValue?: string;
	disabled?: boolean;
	format?: "hex" | "hexa";
	onValueChange?: (value: string, eventDetails: ColorFieldRootChangeEventDetails) => void;
	onValueCommitted?: (value: string, eventDetails: ColorFieldRootCommitEventDetails) => void;
	readOnly?: boolean;
	required?: boolean;
	value?: string;
}

interface ColorFieldRootState extends FieldPrimitive.Root.State {
	disabled: boolean;
	readOnly: boolean;
	required: boolean;
	scrubbing: boolean;
	value: null | PlainColorObject;
}

type Direction = -1 | 1;

type DirectionalChangeReason = {} & (
	| typeof REASONS.keyboard
	| typeof REASONS.scrub
);

interface IncrementValueParameters {
	amount?: number;
	currentValue?: null | PlainColorObject;
	direction: Direction;
	event?: Event | SyntheticEvent;
	reason: DirectionalChangeReason;
}

ColorSpace.register(HSV);
ColorSpace.register(sRGB);

const ColorFieldRootContext = createContext<ColorFieldRootContextValue | null>(null);

const useColorFieldRootContext = (): ColorFieldRootContextValue => {
	const context = use(ColorFieldRootContext);
	return context!;
};

export const ColorAlphaInput = memo(({
	className,
	render,
	style,
	...props
}: Omit<NumberFieldPrimitive.Input.Props, "className" | "render" | "style"> & Pick<NumberFieldPrimitive.Root.Props, "className" | "render" | "style">) => {
	const {
		onValueCommitted,
		setValue,
		state: { value: value_as_color },
	} = useColorFieldRootContext();

	const value = useMemo(
		(): null | number => {
			return value_as_color
				? get_color_alpha(value_as_color) * 100
				: null;
		},
		[value_as_color],
	);

	const set_value = useCallback(
		(value: null | number) => {
			return null !== value && Number.isFinite(value) && value_as_color
				? set_color_alpha(clone_color(value_as_color), value / 100)
				: null;
		},
		[value_as_color],
	);

	const on_value_change = useCallback(
		(value: null | number, event_details: NumberFieldPrimitive.Root.ChangeEventDetails): void => {
			switch (event_details.reason) {
				case REASONS.inputBlur:
				case REASONS.inputChange:
				case REASONS.inputClear:
				case REASONS.inputPaste:
				case REASONS.keyboard:
				case REASONS.none:
				case REASONS.scrub: {
					setValue(set_value(value), event_details);
					break;
				}

				default:
			}
		},
		[set_value, setValue],
	);

	const on_value_committed = useCallback(
		(value: null | number, event_details: NumberFieldPrimitive.Root.CommitEventDetails): void => {
			switch (event_details.reason) {
				case REASONS.inputBlur:
				case REASONS.inputClear:
				case REASONS.keyboard:
				case REASONS.none:
				case REASONS.scrub: {
					onValueCommitted(set_value(value), event_details);
					break;
				}

				default:
			}
		},
		[set_value, onValueCommitted],
	);

	({ className } = useMemo(
		() => mergeProps<FunctionComponent<Pick<NumberFieldPrimitive.Root.Props, "className">>>(
			{ className },
			{ className: "one:flex one:h-8 one:min-w-24 one:rounded-lg one:bg-background one:items-center one:justify-between one:overflow-clip one:outline one:outline-solid one:-outline-offset-1 one:outline-input one:focus-within:outline-ring one:ring-0 one:focus-within:ring-3 one:ring-ring/0 one:focus-within:ring-ring/50 one:disabled:opacity-50 one:transition-[background-color,box-shadow,opacity,outline-color] one:select-none one:cursor-auto" },
		),
		[className],
	));

	return <NumberFieldPrimitive.Root
		className={className}
		data-capture-wheel
		format={{
			maximumFractionDigits: 0,
			useGrouping: false,
		}}
		largeStep={1}
		max={100}
		min={0}
		onValueChange={on_value_change}
		onValueCommitted={on_value_committed}
		role="group"
		smallStep={1}
		step={1}
		value={value}
	>
		<div className="one:flex-none one:flex one:h-full one:ps-2.5 one:pe-0.5 one:items-center one:justify-center one:text-sm one:text-muted-foreground">
			{"\x23"}
		</div>
		<NumberFieldPrimitive.Input
			className="one:flex-auto one:block one:h-full one:min-w-0 one:rounded-e-lg one:border-none one:bg-transparent one:py-0 one:px-1 one:text-end one:text-sm one:text-current one:outline-none one:cursor-auto"
			{...props}
		/>
		<div className="one:flex-none one:flex one:h-full one:ps-0.5 one:pe-2.5 one:items-center one:justify-center one:text-sm one:text-muted-foreground">
			{"\x25"}
		</div>
	</NumberFieldPrimitive.Root>;
});

const ColorArea = memo(({
	ref,
	...props
}: FieldPrimitive.Root.Props) => {
	const {
		className,
		render,
		style,
		...element_props
	} = props;

	const {
		hasPendingCommitRef,
		lastChangedValueRef,
		onValueCommitted,
		setIsScrubbing,
		setValue,
		state: {
			disabled,
			readOnly,
			required,
			scrubbing,
			value: value_as_color,
			...field_state
		},
	} = useColorFieldRootContext();

	const element_ref = useRef<HTMLDivElement>(null);

	const [dragging, set_dragging] = useState(false);
	const [hue, set_hue] = useState(0);
	const [thumb_x, set_thumb_x] = useState(0);
	const [thumb_y, set_thumb_y] = useState(0);

	const element_style_color = useMemo(
		() => {
			return format_color_as_css(
				to_color(
					{
						coords: [hue, 100, 100],
						space: HSV,
					},
					sRGB,
				),
			);
		},
		[hue],
	);
	const element_style = useMemo<CSSProperties>(
		() => ({
			...element_style_color && { color: element_style_color },
		}),
		[element_style_color],
	);

	const thumb_style_color = useMemo(
		() => {
			return value_as_color
				? format_color_as_css(set_color_alpha(clone_color(value_as_color), 1))
				: null;
		},
		[value_as_color],
	);
	const thumb_style = useMemo<CSSProperties>(
		() => ({
			...thumb_style_color && { color: thumb_style_color },
			"--x": `${thumb_x}px`,
			"--y": `${thumb_y}px`,
		}),
		[thumb_style_color, thumb_x, thumb_y],
	);

	useDrag<KeyboardEvent<HTMLDivElement> | MouseEvent<HTMLDivElement> | PointerEvent<HTMLDivElement> | TouchEvent<HTMLDivElement>>(
		({ event, first, last, target, xy: [client_x, client_y] }) => {
			if (first) {
				set_dragging(true);
				setIsScrubbing(true);
			}

			if (target instanceof HTMLElement) {
				const { offsetHeight, offsetWidth } = target;
				const { height, left, top, width } = target.getBoundingClientRect();

				const x = Math.max(0, Math.min(1, (client_x - left) / width));
				const y = Math.max(0, Math.min(1, (client_y - top) / height));

				set_thumb_x(offsetWidth * x);
				set_thumb_y(offsetHeight * y);

				const color = to_color(
					{
						alpha: value_as_color ? get_color_alpha(value_as_color) : 1,
						coords: [hue, x * 100, (1 - y) * 100],
						space: HSV,
					},
					sRGB,
				);

				if (!compare_nullable_color(value_as_color, color)) {
					const { nativeEvent } = event;
					const event_details = createChangeEventDetails(
						REASONS.scrub,
						nativeEvent instanceof globalThis.PointerEvent ? nativeEvent : undefined,
					);

					setValue(color, event_details);
				}
			}

			if (last) {
				set_dragging(false);
				setIsScrubbing(false);

				if (hasPendingCommitRef.current) {
					const { nativeEvent } = event;
					const event_details = createGenericEventDetails(
						REASONS.scrub,
						nativeEvent instanceof globalThis.PointerEvent ? nativeEvent : undefined,
					);

					onValueCommitted(lastChangedValueRef.current, event_details);
				}
			}
		},
		{ target: element_ref },
	);

	useIsoLayoutEffect(
		() => {
			if (dragging || !value_as_color) {
				return;
			}

			const next_hue = get_color_hue(value_as_color);
			if (Number.isFinite(next_hue)) {
				set_hue(next_hue);
			}
		},
		[dragging, value_as_color],
	);

	useIsoLayoutEffect(
		() => {
			if (dragging || !value_as_color) {
				return;
			}

			const element = element_ref.current;
			if (!element) {
				return;
			}

			const { offsetHeight, offsetWidth } = element;
			if (0 >= offsetHeight || 0 >= offsetWidth) {
				return;
			}

			const x = thumb_x / offsetWidth;
			const y = thumb_y / offsetHeight;

			const thumb_color = to_color(
				{
					alpha: get_color_alpha(value_as_color),
					coords: [hue, x * 100, (1 - y) * 100],
					space: HSV,
				},
				sRGB,
			);

			if (compare_color_rgb(value_as_color, thumb_color)) {
				return;
			}

			set_thumb_x(offsetWidth * get_color_saturation(value_as_color) / 100);
			set_thumb_y(offsetHeight * (100 - get_color_brightness(value_as_color)) / 100);
		},
		[dragging, hue, thumb_x, thumb_y, value_as_color],
	);

	const state = useMemo<ColorAreaState>(
		() => ({
			...field_state,
			disabled,
			dragging,
			readOnly,
			required,
			scrubbing,
			value: value_as_color,
		}),
		[
			field_state,
			disabled,
			dragging,
			readOnly,
			required,
			scrubbing,
			value_as_color,
		],
	);

	const element = useRenderElement(
		"div",
		props,
		{
			props: [
				{
					children: <div
						className="one:size-3 one:rounded-full one:translate-x-(--x) one:translate-y-(--y) one:pointer-events-none one:after:block one:after:size-full one:after:rounded-full one:after:bg-current one:after:inset-ring one:after:inset-ring-white one:after:shadow-sm one:after:-translate-1/2"
						style={thumb_style}
					/>,
					style: element_style,
				},
				element_props,
				{
					className: "one:aspect-3/2 one:rounded-md one:bg-current one:bg-[linear-gradient(to_bottom,transparent,black),linear-gradient(to_right,white,transparent)]",
				},
			],
			ref: [element_ref, ref],
			state,
			stateAttributesMapping: {
				value: () => null,
				...fieldValidityMapping,
			},
		},
	);

	return element;
});

export const ColorControlGroup = memo(({
	className,
	...props
}: ComponentProps<"div">) => {
	({ className } = useMemo(
		() => mergeProps<FunctionComponent<Pick<ComponentProps<"div">, "className">>>(
			{ className },
			{ className: "one:flex one:items-center one:gap-2" },
		),
		[className],
	));

	return <div
		className={className}
		role="group"
		{...props}
	/>;
});

export const ColorField = memo(({
	className,
	...props
}: Omit<ColorFieldRootProps, "className"> & Pick<FieldPrimitive.Root.Props, "className">) => {
	return <FieldPrimitive.Root className={className}>
		<ColorFieldInner {...props} />
	</FieldPrimitive.Root>;
});

const ColorFieldInner = memo(({
	ref,
	...props
}: ColorFieldRootProps) => {
	const {
		className,
		defaultValue,
		disabled: disabled_prop = false,
		format = "hexa",
		onValueChange,
		onValueCommitted,
		readOnly = false,
		render,
		required = false,
		style,
		value,
		...element_props
	} = props;

	const {
		disabled: field_disabled,
		setDirty,
		setFilled,
		state: field_state,
		validityData,
	} = useFieldRootContext();

	const default_value_as_color = useMemo(() => defaultValue ? parse_color(defaultValue) : null, [defaultValue]);
	const disabled = useMemo(() => field_disabled ?? disabled_prop, [field_disabled, disabled_prop]);
	const value_as_color = useMemo(() => value ? parse_color(value) : null, [value]);

	const [value_as_color_unwrapped, set_value_as_color_unwrapped] = useControlled({
		controlled: value_as_color,
		default: default_value_as_color,
		name: "ColorField",
		state: "value",
	});

	const value_ref = useValueAsRef(value_as_color_unwrapped);

	const allow_input_sync_ref = useRef(true);
	const has_pending_commit_ref = useRef(false);
	const last_changed_value_ref = useRef<PlainColorObject>(value_as_color_unwrapped);

	const [is_scrubbing, set_is_scrubbing] = useState(false);

	const increment_value = useStableCallback(({
		amount = 1,
		currentValue,
		direction,
		event,
		reason,
	}: IncrementValueParameters): boolean => {
		const current_value = currentValue ?? value_ref.current;
		const current_value_as_number = current_value ? format_color_as_number(current_value) : null;

		if (null !== current_value_as_number) {
			const value = parse_color_from_number(current_value_as_number + amount * direction);

			if (value) {
				const native_event = event as ReasonToEvent<IncrementValueParameters["reason"]> | undefined;
				const details = createChangeEventDetails(reason, native_event, undefined, { direction });

				return set_value(value, details);
			}
		}

		return false;
	});

	const on_value_committed = useStableCallback((
		value: null | PlainColorObject,
		event_details: ColorFieldRootCommitEventDetails,
	): void => {
		has_pending_commit_ref.current = false;

		const resolved_value = value ?? last_changed_value_ref.current;
		if (resolved_value) {
			last_changed_value_ref.current = resolved_value;
			onValueCommitted?.(format_color(resolved_value, format), event_details);
		}
	});

	const set_value = useStableCallback((
		value: null | PlainColorObject,
		details: ColorFieldRootChangeEventDetails,
	): boolean => {
		const { reason } = details;
		const is_input_reason = reason.startsWith("input-") || REASONS.none === reason;

		const resolved_value = value ?? last_changed_value_ref.current;
		const should_fire_change = !compare_nullable_color(value_as_color_unwrapped, resolved_value)
			|| is_input_reason
			&& !allow_input_sync_ref.current;

		if (should_fire_change) {
			if (resolved_value) {
				onValueChange?.(format_color(resolved_value, format), details);
			}

			if (details.isCanceled) {
				return false;
			}

			set_value_as_color_unwrapped(resolved_value);
			setDirty(!compare_nullable_color(resolved_value, parse_color(validityData.initialValue as string)));

			has_pending_commit_ref.current = true;
		}

		const is_commit_reason = ([
			REASONS.inputBlur,
			REASONS.keyboard,
			REASONS.scrub,
		] as ColorFieldRootChangeEventReason[]).includes(reason);
		if (is_commit_reason && resolved_value) {
			last_changed_value_ref.current = resolved_value;
		}

		return should_fire_change;
	});

	const state = useMemo<ColorFieldRootState>(
		() => ({
			...field_state,
			disabled,
			readOnly,
			required,
			scrubbing: is_scrubbing,
			value: value_as_color_unwrapped,
		}),
		[
			field_state,
			disabled,
			readOnly,
			required,
			is_scrubbing,
			value_as_color_unwrapped,
		],
	);

	const context_value = useMemo<ColorFieldRootContextValue>(
		() => ({
			allowInputSyncRef: allow_input_sync_ref,
			hasPendingCommitRef: has_pending_commit_ref,
			incrementValue: increment_value,
			lastChangedValueRef: last_changed_value_ref,
			onValueCommitted: on_value_committed,
			setIsScrubbing: set_is_scrubbing,
			setValue: set_value,
			state,
			valueRef: value_ref,
		}),
		[
			state,
			value_ref,
			increment_value,
			on_value_committed,
			set_value,
		],
	);

	useIsoLayoutEffect(
		() => {
			setFilled(Boolean(value_as_color_unwrapped));
		},
		[value_as_color_unwrapped, setFilled],
	);

	useIsoLayoutEffect(
		() => {
			if (allow_input_sync_ref.current && value_as_color_unwrapped) {
				last_changed_value_ref.current = value_as_color_unwrapped;
			}
		},
		[value_as_color_unwrapped],
	);

	const element = useRenderElement(
		"div",
		props,
		{
			props: element_props,
			ref,
			state,
			stateAttributesMapping: {
				value: () => null,
				...fieldValidityMapping,
			},
		},
	);

	return <ColorFieldRootContext value={context_value}>
		{element}
	</ColorFieldRootContext>;
});

export const ColorHexInput = memo(({
	className,
	...props
}: Omit<FieldPrimitive.Root.Props, "disabled">) => {
	const {
		allowInputSyncRef,
		hasPendingCommitRef,
		incrementValue,
		lastChangedValueRef,
		onValueCommitted,
		setValue,
		state: {
			disabled,
			readOnly,
			required,
			value: value_as_color,
		},
		valueRef,
	} = useColorFieldRootContext();

	const input_ref = useRef<HTMLInputElement>(null);

	const [input_value, set_input_value] = useState(
		() => format_color_as_hex(value_as_color ?? parse_color_from_number(0)!),
	);

	const on_addon_click = useStableCallback((): void => {
		input_ref.current?.focus();
	});

	const on_input_blur = useStableCallback((event: BaseUIEvent<FocusEvent<HTMLInputElement>>): void => {
		if (event.defaultPrevented) {
			return;
		}

		const { nativeEvent } = event;
		const { target } = nativeEvent;
		if (!(target instanceof HTMLInputElement) || target.disabled || target.readOnly) {
			return;
		}

		const had_manual_input = !allowInputSyncRef.current;
		const had_pending_programmatic_change = hasPendingCommitRef.current;

		allowInputSyncRef.current = true;

		const { value: target_value } = target;
		const target_value_trimmed = target_value.trim();
		if (!target_value_trimmed) {
			const event_details = createChangeEventDetails(REASONS.inputClear, nativeEvent);
			setValue(null, event_details);

			if (event_details.isCanceled) {
				return;
			}

			if (had_manual_input || had_pending_programmatic_change || value_as_color) {
				onValueCommitted(null, createGenericEventDetails(REASONS.inputClear, nativeEvent));
			}

			set_input_value(
				format_color_as_hex(value_as_color ?? lastChangedValueRef.current ?? parse_color_from_number(0)!),
			);
			return;
		}

		const committed = had_manual_input
			? parse_color_from_hex(target_value_trimmed, value_as_color ?? undefined)
			: value_as_color;
		if (had_manual_input && null === committed) {
			const restore = lastChangedValueRef.current;
			if (restore && !compare_nullable_color(value_as_color, restore)) {
				setValue(restore, createChangeEventDetails(REASONS.inputBlur, nativeEvent));
			}

			set_input_value(format_color_as_hex(restore ?? parse_color_from_number(0)!));

			if (restore) {
				onValueCommitted(restore, createGenericEventDetails(REASONS.inputBlur, nativeEvent));
			}

			return;
		}

		const should_update_value = !compare_nullable_color(value_as_color, committed);

		const state = {
			value: committed,
		};

		if (should_update_value) {
			const change_details = createChangeEventDetails(REASONS.inputBlur, nativeEvent);
			setValue(committed, change_details);

			if (change_details.isCanceled) {
				return;
			}

			state.value = lastChangedValueRef.current;
		}

		if (had_manual_input || should_update_value || had_pending_programmatic_change) {
			onValueCommitted(state.value, createGenericEventDetails(REASONS.inputBlur, nativeEvent));
		}

		const canonical_text = format_color_as_hex(
			state.value ?? lastChangedValueRef.current ?? parse_color_from_number(0)!,
		);
		if (input_value !== canonical_text) {
			set_input_value(canonical_text);
		}
	});

	const on_input_key_down = useStableCallback((event: BaseUIEvent<KeyboardEvent<HTMLInputElement>>): void => {
		if (event.defaultPrevented) {
			return;
		}

		const { nativeEvent } = event;
		const { target } = nativeEvent;
		if (!(target instanceof HTMLInputElement) || target.disabled || target.readOnly) {
			return;
		}

		const { key } = event;

		if (event.ctrlKey || event.metaKey) {
			return;
		}

		const is_step_key = ["ArrowDown", "ArrowUp"].includes(key);
		if (event.altKey && !is_step_key) {
			return;
		}

		const is_navigate_key = [
			"ArrowLeft",
			"ArrowRight",
			"Backspace",
			"Delete",
			"Enter",
			"Escape",
			"Tab",
		].includes(key);
		if (is_navigate_key) {
			return;
		}

		const {
			selectionEnd: selection_end,
			selectionStart: selection_start,
			value: current_value,
		} = target;

		const current_value_trimmed = current_value.trim();

		const is_allowed_key = (/^[\x30-\x39\x41-\x46\x61-\x66]$/u).test(key);

		const selection_length = null === selection_start || null === selection_end ? 0 : selection_end - selection_start;

		if (is_allowed_key && 6 > current_value_trimmed.length - selection_length) {
			return;
		}

		const state: {
			boundary_value: null | number;
			changed: boolean;
		} = {
			boundary_value: null,
			changed: false,
		};

		switch (key) {
			case "End": {
				state.boundary_value = 0xFF_FF_FF;
				break;
			}

			case "Home": {
				state.boundary_value = 0;
				break;
			}

			default:
		}

		const is_boundary_or_step_key = null !== state.boundary_value || is_step_key;
		if (1 < key.length && !is_boundary_or_step_key) {
			return;
		}

		event.preventDefault();
		event.stopPropagation();

		if (is_boundary_or_step_key) {
			allowInputSyncRef.current = true;
		}

		if (is_step_key) {
			const had_manual_input = !allowInputSyncRef.current;
			if (!had_manual_input) {
				const current_value = valueRef.current;
				if (current_value) {
					lastChangedValueRef.current = current_value;
				}
			}

			state.changed = incrementValue({
				amount: 0x00_00_01_00,
				currentValue: parse_color_from_hex(current_value_trimmed, value_as_color ?? undefined),
				direction: "ArrowUp" === event.key ? 1 : -1,
				event: nativeEvent,
				reason: REASONS.keyboard,
			});
		}
		else
			if (null !== state.boundary_value) {
				state.changed = setValue(
					parse_color_from_hex(state.boundary_value.toString(16), value_as_color ?? undefined),
					createChangeEventDetails(REASONS.keyboard, nativeEvent),
				);
			}

		if (state.changed) {
			onValueCommitted(lastChangedValueRef.current, createGenericEventDetails(REASONS.keyboard, nativeEvent));
		}
	});

	const on_input_paste = useStableCallback((event: BaseUIEvent<ClipboardEvent<HTMLInputElement>>): void => {
		if (event.defaultPrevented) {
			return;
		}

		const { nativeEvent } = event;
		const { target } = nativeEvent;
		if (!(target instanceof HTMLInputElement) || target.disabled || target.readOnly) {
			return;
		}

		const value = (() => {
			try {
				return event.clipboardData.getData("text/plain").trim();
			}
			catch {}
			return null;
		})();

		if (null === value) {
			return;
		}

		event.preventDefault();

		const input = event.currentTarget;
		const input_target = input.value;
		const next_text = input_target.slice(0, input.selectionStart!) + value + input_target.slice(input.selectionEnd!);

		const color = (() => {
			try {
				return to_color(next_text, sRGB);
			}
			catch {
				try {
					return to_color(`\x23${next_text}`, sRGB);
				}
				catch {}
			}
			return null;
		})();

		if (color) {
			allowInputSyncRef.current = false;
			setValue(color, createChangeEventDetails(REASONS.inputPaste, nativeEvent));
			set_input_value(format_color_as_hex(color));
		}
	});

	const on_input_value_change = useCallback(
		(value: string, event_details: ColorFieldRootChangeEventDetails): void => {
			const current_value_trimmed = value.trim();
			if (!current_value_trimmed) {
				allowInputSyncRef.current = false;
				set_input_value(value);
				setValue(null, createChangeEventDetails(REASONS.inputClear, event_details.event));
				return;
			}

			const is_valid_character_string = (/^\x23?[\x30-\x39\x41-\x46\x61-\x66]{0,6}$/u).test(value);
			if (!is_valid_character_string) {
				return;
			}

			allowInputSyncRef.current = false;
			set_input_value(value);

			const color = parse_color_from_hex(value, value_as_color ?? undefined);
			if (color) {
				setValue(color, createChangeEventDetails(REASONS.inputChange, event_details.event));
			}
		},
		[
			allowInputSyncRef,
			value_as_color,
			setValue,
		],
	);

	useIsoLayoutEffect(
		() => {
			if (allowInputSyncRef.current) {
				set_input_value(
					format_color_as_hex(value_as_color ?? lastChangedValueRef.current ?? parse_color_from_number(0)!),
				);
			}
		},
		[allowInputSyncRef, lastChangedValueRef, value_as_color],
	);

	({ className } = useMemo(
		() => mergeProps<FunctionComponent<Pick<FieldPrimitive.Root.Props, "className">>>(
			{
				className,
				...props,
			},
			{ className: "one:flex one:h-8 one:min-w-24 one:rounded-lg one:bg-background one:items-center one:justify-between one:overflow-clip one:outline one:outline-solid one:-outline-offset-1 one:outline-input one:focus-within:outline-ring one:ring-0 one:focus-within:ring-3 one:ring-ring/0 one:focus-within:ring-ring/50 one:disabled:opacity-50 one:transition-[background-color,box-shadow,opacity,outline-color] one:select-none one:cursor-text one:disabled:cursor-auto" },
		),
		[className, props],
	));

	return <FieldPrimitive.Root
		className={className}
		data-capture-wheel
		disabled={disabled}
		role="group"
		{...props}
	>
		<div
			className="one:flex-none one:flex one:h-full one:ps-2.5 one:pe-0.5 one:items-center one:justify-center one:text-sm one:text-muted-foreground"
			onClick={on_addon_click}
		>
			{"\x23"}
		</div>
		<InputPrimitive
			className="one:flex-auto one:h-full one:min-w-0 one:rounded-e-lg one:border-none one:bg-transparent one:py-0 one:ps-1 one:pe-2.5 one:text-sm one:text-current one:outline-none one:cursor-auto"
			onBlur={on_input_blur}
			onKeyDown={on_input_key_down}
			onPaste={on_input_paste}
			onValueChange={on_input_value_change}
			readOnly={readOnly}
			ref={input_ref}
			required={required}
			value={input_value}
		/>
	</FieldPrimitive.Root>;
});

const ColorPickerDialog = memo((props: DialogPrimitive.Popup.Props) => {
	return <DialogPrimitive.Popup {...props}>
		<div className="one:flex one:flex-col one:w-64 one:rounded-lg one:bg-popover one:py-4 one:px-3 one:items-stretch one:gap-3">
			<header>
				<div className="one:flex one:items-center one:justify-between">
					<button className="one:flex one:size-5 one:rounded-full one:border-none one:bg-transparent one:p-0 one:items-center one:justify-center one:text-muted-foreground">
						<PipetteIcon className="one:block one:size-3" />
					</button>
					<DialogPrimitive.Close className="one:flex one:size-5 one:rounded-full one:border-none one:bg-transparent one:p-0 one:items-center one:justify-center one:text-muted-foreground">
						<XIcon className="one:block one:size-3" />
					</DialogPrimitive.Close>
				</div>
			</header>
			<ColorArea />
		</div>
	</DialogPrimitive.Popup>;
});

export const ColorSwatch = memo(({
	className,
	style,
	...props
}: ComponentProps<"div">) => {
	const { state: { value: value_as_color } } = useColorFieldRootContext();

	const style_color = useMemo(() => value_as_color ? format_color(value_as_color) : null, [value_as_color]);

	({ className } = useMemo(
		() => mergeProps<FunctionComponent<Pick<ComponentProps<"div">, "className">>>(
			{ className },
			{ className: "one:after:block one:after:size-full one:after:rounded-full one:after:bg-current one:pointer-events-none" },
			{ className: "one:flex-none one:block one:size-7 one:rounded-full one:bg-size-[28px_28px] one:bg-[conic-gradient(#000_25%,transparent_0_50%,#000_0_75%,transparent_0)] one:select-none one:cursor-auto" },
		),
		[className],
	));

	({ style } = useMemo(
		() => mergeProps<FunctionComponent<Pick<ComponentProps<"div">, "style">>>(
			{
				style: {
					...style_color && { color: style_color },
				},
			},
			{ style },
		),
		[style, style_color],
	));

	return <div
		className={className}
		style={style}
		{...props}
	/>;
});

export const ColorSwatchPicker = memo(({
	className,
	...props
}: Omit<DialogPrimitive.Trigger.Props, "className"> & Pick<ComponentProps<"div">, "className">) => {
	const ref = useRef<HTMLDivElement>(null);

	({ className } = useMemo(
		() => mergeProps<FunctionComponent<Pick<ComponentProps<"div">, "className">>>(
			{ className },
			{ className: "one:anchor-scope-[--color-swatch-picker] one:flex-none one:size-8 one:rounded-full one:select-none one:cursor-auto" },
		),
		[className],
	));

	return <div
		className={className}
		ref={ref}
	>
		<DialogPrimitive.Root>
			<DialogPrimitive.Trigger
				className="one:anchor-[--color-swatch-picker] one:flex one:size-full one:rounded-full one:border-none one:bg-transparent one:p-0 one:items-center one:justify-center one:inset-ring-0 one:data-popup-open:inset-ring one:focus-visible:inset-ring one:inset-ring-input one:data-popup-open:inset-ring-ring one:focus-visible:inset-ring-ring one:ring-0 one:focus-visible:ring-3 one:ring-input one:focus-visible:ring-ring/50 one:outline-none one:disabled:opacity-50 one:transition-[box-shadow,opacity] one:cursor-auto"
				{...props}
			>
				<ColorSwatch />
			</DialogPrimitive.Trigger>
			<DialogPrimitive.Portal container={ref}>
				<div className="one:isolate one:absolute one:z-50 one:position-anchor-[--color-swatch-picker] one:top-[anchor(center)] one:right-[anchor(left)] one:mr-1 one:-translate-y-1/2">
					<ColorPickerDialog />
				</div>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	</div>;
});

function compare_color(left: PlainColorObject, right: PlainColorObject): boolean {
	return left === right || equal_color(left, right);
}

function compare_color_rgb(left: PlainColorObject, right: PlainColorObject): boolean {
	return compare_color(
		set_color_alpha(clone_color(left), 1),
		set_color_alpha(clone_color(right), 1),
	);
}

function compare_nullable_color(left: null | PlainColorObject, right: null | PlainColorObject): boolean {
	return left && right
		? compare_color(left, right)
		: left === right;
}

function format_color(input: PlainColorObject, format: "hex" | "hexa" = "hexa"): string {
	try {
		return serialize_color(
			input,
			{
				alpha: "hexa" === format,
				collapse: false,
				format: "hex",
				inGamut: true,
			},
		)
			.toUpperCase();
	}
	catch {}
	return "";
}

function format_color_as_css(input: PlainColorObject): string {
	try {
		return serialize_color(input);
	}
	catch {}
	return "";
}

function format_color_as_hex(input: PlainColorObject): string {
	return format_color(input, "hex").slice(1);
}

function format_color_as_number(input: PlainColorObject): null | number {
	const hex = format_color(input).slice(1);
	const number = Number.parseInt(hex, 16);
	return Number.isFinite(number) ? number : null;
}

function get_color_alpha(input: PlainColorObject): number {
	return get_color_prop(input, "alpha");
}

function get_color_brightness(input: PlainColorObject): number {
	return get_color_prop(input, ["hsv", "v"]);
}

function get_color_hue(input: PlainColorObject): number {
	return get_color_prop(input, ["hsv", "h"]);
}

function get_color_saturation(input: PlainColorObject): number {
	return get_color_prop(input, ["hsv", "s"]);
}

function parse_color(input: string): null | PlainColorObject {
	try {
		return get_color(input);
	}
	catch {}
	return null;
}

function parse_color_from_hex(input: string, reference?: PlainColorObject): null | PlainColorObject {
	const color = parse_color(`\x23${input}`);
	if (color) {
		return reference
			? set_color_alpha(color, get_color_alpha(reference))
			: color;
	}
	return null;
}

function parse_color_from_number(input: number): null | PlainColorObject {
	return parse_color(`\x23${input.toString(16).padStart(8, "0")}`);
}

function set_color_alpha(input: PlainColorObject, alpha: number): PlainColorObject {
	return set_color_prop(input, "alpha", alpha);
}
