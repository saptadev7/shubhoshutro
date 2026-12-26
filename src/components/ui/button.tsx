import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-semibold leading-none transition-[background-color,color,border-color,box-shadow] duration-150 select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-ink text-shankha hover:bg-ink/90 shadow-sm",
        dark: "bg-ink text-shankha hover:bg-ink/90 shadow-sm",
        outline:
          "border border-ink/20 bg-white/70 text-ink hover:bg-white hover:border-ink/40",
        secondary: "border border-ink/10 bg-white/60 text-ink hover:bg-white",
        ghost: "border border-transparent text-ink hover:bg-black/5",
        danger: "bg-sindoor text-white hover:bg-sindoor/90",
        dangerOutline:
          "border border-sindoor/40 bg-white text-sindoor hover:bg-sindoor-soft",
        inverse:
          "border border-white/30 bg-white/20 text-ink hover:bg-white/30",
        link: "rounded-sm border-0 bg-transparent px-0 font-semibold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink",
      },
      size: {
        xs: "min-h-9 px-3 text-xs [&_svg]:size-3.5",
        sm: "min-h-10 px-4 text-sm [&_svg]:size-4",
        md: "min-h-11 px-5 text-[15px] [&_svg]:size-4",
        lg: "min-h-12 px-6 text-base [&_svg]:size-5",
        icon: "size-11 rounded-full p-0 [&_svg]:size-4.5",
        iconSm: "size-9 rounded-full p-0 [&_svg]:size-4",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
