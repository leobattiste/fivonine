"use client";
import * as React from "react";
import * as Primitive from "@radix-ui/react-toggle";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
export const toggleVariants = cva("rte-tool", {
  variants: {
    variant: { default: "", outline: "rte-outline" },
    size: { default: "", sm: "", lg: "rte-tool-lg" },
  },
  defaultVariants: { variant: "default", size: "default" },
});
export const Toggle = React.forwardRef<
  React.ElementRef<typeof Primitive.Root>,
  React.ComponentPropsWithoutRef<typeof Primitive.Root> &
    VariantProps<typeof toggleVariants>
>(({ className, variant, size, ...props }, ref) => (
  <Primitive.Root
    ref={ref}
    className={cn(toggleVariants({ variant, size }), className)}
    {...props}
  />
));
Toggle.displayName = "Toggle";
