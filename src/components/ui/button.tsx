import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] font-bold leading-none transition-[background-color,color,border-color,transform,box-shadow] duration-150 select-none disabled:pointer-events-none disabled:bg-line disabled:border-line disabled:text-muted disabled:shadow-none active:scale-[0.985] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "border border-ink bg-mustard text-ink shadow-[0_2px_0_0_#080808] hover:bg-[#ffd233] active:shadow-none",
        dark: "border border-ink bg-ink text-shankha hover:bg-ink-soft",
        outline:
          "border border-line-strong bg-shankha text-ink hover:border-ink hover:bg-paper",
        secondary: "border border-line bg-paper text-ink hover:border-ink hover:bg-sand",
        ghost: "border border-transparent text-ink hover:bg-paper",
        danger: "border border-sindoor bg-sindoor text-white hover:bg-[#a90d26]",
        dangerOutline:
          "border border-sindoor/50 bg-shankha text-sindoor hover:border-sindoor hover:bg-sindoor-soft",
        inverse:
          "border border-shankha/30 bg-shankha text-ink hover:border-shankha hover:bg-mustard",
        link: "rounded-sm border-0 bg-transparent px-0 font-semibold text-ink underline decoration-mustard decoration-2 underline-offset-4 hover:decoration-ink",
      },
      size: {
        xs: "min-h-9 px-3 text-xs [&_svg]:size-3.5",
        sm: "min-h-10 px-4 text-sm [&_svg]:size-4",
        md: "min-h-12 px-5 text-[15px] [&_svg]:size-4",
        lg: "min-h-[52px] px-6 text-base [&_svg]:size-5",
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
