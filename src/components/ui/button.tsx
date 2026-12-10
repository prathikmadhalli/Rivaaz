import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline:
          "border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        pill: "rounded-full border border-champagne/50 bg-transparent text-champagne font-sans uppercase tracking-[0.16em] text-xs hover:bg-amber/25 hover:border-champagne/80 transition-all duration-500",
        gold: "rounded-none bg-champagne text-espresso-deep font-sans uppercase tracking-[0.16em] text-xs font-medium hover:bg-ivory shadow-soft",
        amber:
          "rounded-none bg-amber text-espresso-deep font-sans uppercase tracking-[0.16em] text-xs font-semibold hover:bg-amber/90 glow-amber",
        hairline:
          "rounded-none border border-hairline bg-transparent text-champagne font-sans uppercase tracking-[0.16em] text-xs hover:border-champagne/60 hover:bg-champagne/5",
        icon: "rounded-full text-champagne hover:bg-champagne/10",
      },
      size: {
        default: "min-h-11 px-4 py-2",
        sm: "min-h-11 rounded-md px-3.5 text-xs",
        lg: "min-h-11 rounded-md px-8",
        icon: "h-11 w-11",
        xl: "h-12 px-8",
        pill: "min-h-11 pl-6 pr-5",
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
