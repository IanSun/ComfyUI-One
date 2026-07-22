import type { BaseUIEvent } from "@base-ui/react";
import type { PlainColorObject } from "colorjs.io";
import type { ClipboardEvent, ComponentProps, FocusEvent, FunctionComponent, KeyboardEvent } from "react";

import {
	Dialog as DialogPrimitive,
	Field as FieldPrimitive,
	Input as InputPrimitive,
	mergeProps,
	NumberField as NumberFieldPrimitive,
	useRender,
} from "@base-ui/react";
import { useIsoLayoutEffect } from "@base-ui/utils/useIsoLayoutEffect";
import {
	clone as clone_color,
	ColorSpace,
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

ColorSpace.register(HSV);
ColorSpace.register(sRGB);

const ColorFieldRootContext = createContext<{
	set_value_as_color: (value: null | PlainColorObject) => void;
	value_as_color: null | PlainColorObject;
} | null>(null);

const useColorFieldRootContext = () => {
	const context = use(ColorFieldRootContext);
	return context!;
};

export const ColorAlphaInput = memo(({
	className,
	...props
}: Omit<NumberFieldPrimitive.Root.Props, "defaultValue" | "onValueChange" | "onValueCommitted" | "value">) => {
	const {
		set_value_as_color,
		value_as_color,
	} = useColorFieldRootContext();

	const value = useMemo(
		(): null | number => {
			const alpha = get_color_alpha(value_as_color);
			return null === alpha ? null : alpha * 1e2;
		},
		[value_as_color],
	);

	const on_value_change = useCallback(
		(value: null | number): void => {
			const color = null !== value && !Number.isNaN(value) && value_as_color
				? set_color_prop(clone_color(value_as_color), "alpha", value / 1e2)
				: null;
			set_value_as_color(color);
		},
		[value_as_color, set_value_as_color],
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
		max={100}
		min={0}
		onValueChange={on_value_change}
		role="group"
		smallStep={1}
		value={value}
		{...props}
	>
		<div className="one:flex-none one:flex one:h-full one:ps-2.5 one:pe-0.5 one:items-center one:justify-center one:text-sm one:text-muted-foreground">
			{"\x23"}
		</div>
		<NumberFieldPrimitive.Input className="one:flex-auto one:block one:h-full one:min-w-0 one:rounded-e-lg one:border-none one:bg-transparent one:py-0 one:px-1 one:text-end one:text-sm one:text-current one:outline-none one:cursor-auto" />
		<div className="one:flex-none one:flex one:h-full one:ps-0.5 one:pe-2.5 one:items-center one:justify-center one:text-sm one:text-muted-foreground">
			{"\x25"}
		</div>
	</NumberFieldPrimitive.Root>;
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
	defaultValue,
	format = "hexa",
	onValueChange,
	value,
	...props
}: {
	defaultValue?: string;
	format?: "hex" | "hexa";
	onValueChange?: (value: string) => void;
	value?: string;
} & FieldPrimitive.Root.Props) => {
	const value_as_color = useMemo(
		() => {
			if (value) {
				try {
					return get_color(value);
				}
				catch {}
			}
			return null;
		},
		[value],
	);

	const set_value_as_color_callback = useCallback(
		(value: null | PlainColorObject): void => {
			onValueChange?.(format_color(value, format));
		},
		[
			format,
			onValueChange,
		],
	);

	const context_value = useMemo(
		() => ({
			set_value_as_color: set_value_as_color_callback,
			value_as_color,
		}),
		[value_as_color, set_value_as_color_callback],
	);

	return <ColorFieldRootContext value={context_value}>
		<FieldPrimitive.Root
			className={className}
			{...props}
		/>
	</ColorFieldRootContext>;
});

export const ColorHexInput = memo(({
	className,
	onClick,
	...props
}: FieldPrimitive.Root.Props) => {
	const {
		set_value_as_color,
		value_as_color,
	} = useColorFieldRootContext();

	const allow_input_sync_ref = useRef(true);
	const input_ref = useRef<HTMLInputElement>(null);

	const [input_value, set_input_value] = useState(() => format_color_as_hex(value_as_color));

	const on_blur = useCallback(
		(event: BaseUIEvent<FocusEvent<HTMLInputElement>>): void => {
			if (event.defaultPrevented) {
				return;
			}

			const { target } = event.nativeEvent;

			if (!(target instanceof HTMLInputElement) || target.disabled || target.readOnly) {
				return;
			}

			const had_manual_input = !allow_input_sync_ref.current;

			allow_input_sync_ref.current = true;

			const committed = had_manual_input
				? parse_color_from_hex(value_as_color, target.value.trim())
				: value_as_color;

			if (had_manual_input && !committed) {
				const canonical_text = format_color_as_hex(value_as_color);
				if (input_value !== canonical_text) {
					set_input_value(canonical_text);
				}
				return;
			}

			const should_update_value = committed && format_color(value_as_color) !== format_color(committed);
			const should_commit = had_manual_input || should_update_value;
			if (should_commit) {
				set_value_as_color(committed);
			}

			const canonical_text = format_color_as_hex(committed);
			if (input_value !== canonical_text) {
				set_input_value(canonical_text);
			}
		},
		[input_value, value_as_color, set_value_as_color],
	);

	const on_input_value_change = useCallback(
		(value: string): void => {
			value = value.replaceAll(/[^0-9a-fA-F]/gu, "").slice(0, 6);

			allow_input_sync_ref.current = false;

			set_input_value(value);

			const { length } = value;
			if (0 < length && 3 !== length && 6 !== length) {
				return;
			}

			const color = parse_color_from_hex(value_as_color, value);

			if (color) {
				set_value_as_color(color);
			}
		},
		[value_as_color, set_value_as_color],
	);

	const on_key_down = useCallback(
		(event: BaseUIEvent<KeyboardEvent<HTMLInputElement>>): void => {
			if (event.defaultPrevented) {
				return;
			}

			const { target } = event.nativeEvent;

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

			const is_navigate_key = ["ArrowLeft", "ArrowRight", "Backspace", "Delete", "Enter", "Escape", "Tab"].includes(key);
			if (is_navigate_key) {
				return;
			}

			const value = target.value.trim();

			const is_allowed_key = (/^[\x30-\x39\x41-\x46\x61-\x66]$/u).test(key);
			if (is_allowed_key && 6 > value.length) {
				return;
			}

			const is_boundary_key = ["End", "Home"].includes(key);
			const is_boundary_or_step_key = is_boundary_key || is_step_key;

			if (!is_boundary_or_step_key && 1 < key.length) {
				return;
			}

			const value_as_number = Number.parseInt(value, 16);
			if (Number.isNaN(value_as_number)) {
				return;
			}

			event.preventDefault();
			event.stopPropagation();

			if (is_boundary_or_step_key) {
				allow_input_sync_ref.current = true;
			}

			const [min, max] = [0, 0xFF_FF_FF];
			const next_value_as_number = ((): null | number => {
				switch (key) {
					case "ArrowDown": {
						return value_as_number - 1;
					}

					case "ArrowUp": {
						return value_as_number + 1;
					}

					case "End": {
						return max;
					}

					case "Home": {
						return min;
					}

					default: {
						return null;
					}
				}
			})();

			if (null === next_value_as_number) {
				return;
			}

			const next_clamp_value_as_number = Math.max(min, Math.min(max, next_value_as_number));
			if (value_as_number === next_clamp_value_as_number) {
				return;
			}

			const next_value = next_clamp_value_as_number.toString(16).padStart(6, "0");
			const color = parse_color_from_hex(value_as_color, next_value);
			if (color) {
				set_value_as_color(color);
				set_input_value(next_value);
			}
		},
		[value_as_color, set_value_as_color],
	);

	const on_paste = useCallback(
		(event: BaseUIEvent<ClipboardEvent<HTMLInputElement>>): void => {
			if (event.defaultPrevented) {
				return;
			}

			const { target } = event.nativeEvent;

			if (!(target instanceof HTMLInputElement) || target.disabled || target.readOnly) {
				return;
			}

			const value = (() => {
				try {
					return event.clipboardData.getData("text/plain").trim();
				}
				catch {}
				return "";
			})();

			const color = (() => {
				try {
					return to_color(value, sRGB);
				}
				catch {
					try {
						return to_color(`\x23${value}`, sRGB);
					}
					catch {}
				}
				return null;
			})();

			if (!color) {
				return;
			}

			event.preventDefault();

			allow_input_sync_ref.current = true;

			set_value_as_color(color);
			set_input_value(format_color_as_hex(color));
		},
		[set_value_as_color],
	);

	useIsoLayoutEffect(() => {
		if (allow_input_sync_ref.current) {
			const canonical = format_color_as_hex(value_as_color);
			if (input_value !== canonical) {
				set_input_value(canonical);
			}
		}
	}, [input_value, value_as_color]);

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

	({ onClick } = useMemo(
		() => mergeProps<FunctionComponent<Pick<FieldPrimitive.Root.Props, "onClick">>>(
			{
				onClick: () => {
					input_ref.current?.focus();
				},
			},
			{ onClick },
		),
		[onClick],
	));

	return <FieldPrimitive.Root
		className={className}
		data-capture-wheel
		onClick={onClick}
		role="group"
		{...props}
	>
		<div className="one:flex-none one:flex one:h-full one:ps-2.5 one:pe-0.5 one:items-center one:justify-center one:text-sm one:text-muted-foreground one:pointer-events-none">
			{"\x23"}
		</div>
		<InputPrimitive
			className="one:flex-auto one:h-full one:min-w-0 one:rounded-e-lg one:border-none one:bg-transparent one:py-0 one:ps-1 one:pe-2.5 one:text-sm one:text-current one:outline-none one:cursor-auto"
			onBlur={on_blur}
			onKeyDown={on_key_down}
			onPaste={on_paste}
			onValueChange={on_input_value_change}
			ref={input_ref}
			value={input_value}
		/>
	</FieldPrimitive.Root>;
});

const ColorPickerDialog = memo((props: DialogPrimitive.Popup.Props) => {
	const { value_as_color } = useColorFieldRootContext();

	const hue = useMemo(() => get_color_hue(value_as_color), [value_as_color]);

	const color_area_prop = useMemo(
		() => ({
			style: {
				...null !== hue && {
					color: serialize_color(
						to_color(
							{
								coords: [hue, 100, 100],
								space: HSV,
							},
							sRGB,
						),
					),
				},
			},
		}),
		[hue],
	);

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
			<div
				className="one:aspect-3/2 one:rounded-md one:bg-current one:bg-[linear-gradient(to_bottom,transparent,black),linear-gradient(to_right,white,transparent)]"
				{...color_area_prop}
			>

			</div>
		</div>
	</DialogPrimitive.Popup>;
});

export const ColorSwatch = memo(({
	render,
	...props
}: useRender.ComponentProps<"div", { value: string }>) => {
	const { value_as_color } = useColorFieldRootContext();

	const value = useMemo(() => format_color(value_as_color), [value_as_color]);

	const state = useMemo(() => ({ value }), [value]);

	const element = useRender({
		defaultTagName: "div",
		props: mergeProps<"div">(
			{
				style: {
					color: value,
				},
			},
			props,
			{ className: "one:after:block one:after:size-full one:after:rounded-full one:after:bg-current one:pointer-events-none" },
			{ className: "one:flex-none one:block one:size-7 one:rounded-full one:bg-size-[28px_28px] one:bg-[conic-gradient(#000_25%,transparent_0_50%,#000_0_75%,transparent_0)] one:select-none one:cursor-auto" },
		),
		render,
		state,
	});

	return element;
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

function format_color(value: null | PlainColorObject, format: "hex" | "hexa" = "hexa"): string {
	if (value) {
		try {
			return serialize_color(
				value,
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
	}
	return "";
}

function format_color_as_hex(value: null | PlainColorObject): string {
	if (value) {
		const hex = serialize_color(
			value,
			{
				alpha: false,
				collapse: false,
				format: "hex",
				inGamut: true,
			},
		);
		return hex.slice(1).toUpperCase();
	}
	return "";
}

function get_color_alpha(value: null | PlainColorObject): null | number {
	return value ? get_color_prop(value, "alpha") : null;
}

function get_color_hue(value: null | PlainColorObject): null | number {
	return value ? get_color_prop(value, ["hsv", "h"]) : null;
}

function parse_color_from_hex(color: null | PlainColorObject, value: string): null | PlainColorObject {
	if (color && [3, 6].includes(value.length)) {
		try {
			const hex_color = to_color(`\x23${value}`, sRGB);
			const alpha = get_color_prop(color, "alpha");
			return set_color_prop(hex_color, "alpha", alpha);
		}
		catch {}
	}
	return null;
}
