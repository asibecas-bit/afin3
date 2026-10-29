import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "border-2 border-ink bg-primary text-primary-foreground shadow-print-sm hover:-translate-x-px hover:-translate-y-px hover:shadow-print active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
        accent:
          "border-2 border-ink bg-accent text-accent-foreground shadow-print-sm hover:-translate-x-px hover:-translate-y-px hover:shadow-print active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
        sage: "border-2 border-ink bg-sage text-sage-foreground shadow-print-sm hover:-translate-x-px hover:-translate-y-px hover:shadow-print active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
        destructive:
          "border-2 border-ink bg-destructive text-destructive-foreground shadow-print-sm hover:bg-destructive/90",
        outline:
          "border-2 border-ink bg-card text-foreground shadow-print-sm hover:-translate-x-px hover:-translate-y-px hover:shadow-print active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-secondary hover:text-secondary-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-12 px-8 text-base",
        xl: "h-16 px-10 text-lg",
        icon: "h-10 w-10",
        "icon-xl": "h-16 w-16 [&_svg]:size-7",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };

