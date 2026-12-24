import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold leading-none transition-[background-color,color,border-color,transform,box-shadow] duration-150 select-none disabled:pointer-events-none disabled:opacity-50 active:translate-y-px [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "border border-ink bg-mustard text-ink shadow-[0_2px_0_0_#080808] hover:bg-[#ffd233] active:shadow-none",
        dark: "border border-ink bg-ink text-shankha hover:bg-ink-soft",
        outline:
          "border border-line-strong bg-transparent text-ink hover:border-ink hover:bg-paper",
        secondary: "border border-line bg-paper text-ink hover:border-ink hover:bg-sand",
        ghost: "border border-transparent text-ink hover:bg-paper",
        danger: "border border-sindoor bg-sindoor text-white hover:bg-[#a90d26]",
        dangerOutline:
          "border border-sindoor/40 bg-transparent text-sindoor hover:border-sindoor hover:bg-sindoor-soft",
        inverse:
          "border border-shankha/30 bg-shankha text-ink hover:border-shankha hover:bg-mustard",
        link: "rounded-sm border-0 bg-transparent px-0 text-ink underline decoration-mustard decoration-2 underline-offset-4 hover:decoration-ink",
      },
      size: {
        xs: "h-8 px-3 text-xs [&_svg]:size-3.5",
        sm: "h-9 px-4 text-sm [&_svg]:size-4",
        md: "h-11 px-5 text-sm [&_svg]:size-4",
        lg: "h-13 px-7 text-base [&_svg]:size-5",
        icon: "size-10 p-0 [&_svg]:size-4",
        iconSm: "size-8 p-0 [&_svg]:size-3.5",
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
