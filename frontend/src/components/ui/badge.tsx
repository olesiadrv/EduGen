import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
    "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
    {
        variants: {
            variant: {
                default: "border-transparent bg-blue-500/20 text-blue-300",
                ready: "border-transparent bg-emerald-500/20 text-emerald-300",
                processing: "border-transparent bg-blue-500/20 text-blue-300",
                pending: "border-transparent bg-slate-500/20 text-slate-300",
                error: "border-transparent bg-red-500/20 text-red-300",
                secondary: "border-white/10 bg-white/5 text-slate-300",
            },
        },
        defaultVariants: { variant: "default" },
    }
)

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> { }

function Badge({ className, variant, ...props }: BadgeProps) {
    return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
