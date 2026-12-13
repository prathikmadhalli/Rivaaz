import { AlertTriangle, Check, Info } from "lucide-react";
import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const badgeBase = "flex h-5 w-5 shrink-0 items-center justify-center rounded-full shadow-xs";

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      icons={{
        success: (
          <span
            className={badgeBase}
            style={{ background: "linear-gradient(135deg, #F4D9A0, #E5A952)", color: "#2A2016" }}
          >
            <Check className="h-3 w-3 stroke-[2.75]" />
          </span>
        ),
        info: (
          <span
            className={badgeBase}
            style={{ background: "linear-gradient(135deg, #F4D9A0, #E5A952)", color: "#2A2016" }}
          >
            <Info className="h-3 w-3 stroke-[2.5]" />
          </span>
        ),
        warning: (
          <span
            className={badgeBase}
            style={{ background: "linear-gradient(135deg, #F1B664, #C9822D)", color: "#2A2016" }}
          >
            <AlertTriangle className="h-3 w-3 stroke-[2.5]" />
          </span>
        ),
        error: (
          <span
            className={badgeBase}
            style={{ background: "linear-gradient(135deg, #F3A38E, #DC6F55)", color: "#26120E" }}
          >
            <span className="text-[11px] font-bold leading-none">!</span>
          </span>
        ),
      }}
      toastOptions={{
        classNames: {
          toast: "group toast font-sans",
          description: "text-champagne/85",
          actionButton:
            "rounded-full bg-champagne px-3 py-1 text-xs font-medium text-espresso-deep",
          cancelButton: "rounded-full bg-espresso px-3 py-1 text-xs text-champagne",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
