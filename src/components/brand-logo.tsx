import * as React from "react";
import Image from "next/image";
import { BRAND } from "@/lib/config/brand";

interface BrandBadgeProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: {
    wrapper: "w-9 h-9 rounded-xl",
    inner: "rounded-[11px]",
    text: "text-sm",
    imgPx: 36,
  },
  md: {
    wrapper: "w-10 h-10 rounded-xl",
    inner: "rounded-[11px]",
    text: "text-lg",
    imgPx: 40,
  },
  lg: {
    wrapper: "w-12 h-12 rounded-2xl",
    inner: "rounded-[15px]",
    text: "text-base",
    imgPx: 48,
  },
};

/**
 * Displays either the configured image logo (`BRAND.logoImageUrl`)
 * or the styled gradient monogram (`BRAND.logoInitials`).
 */
export function BrandBadge({ size = "md", className = "" }: BrandBadgeProps) {
  const s = SIZE_CLASSES[size];

  if (BRAND.logoImageUrl) {
    return (
      <div
        className={`relative ${s.wrapper} overflow-hidden flex-shrink-0 border border-border/60 bg-background shadow-md ${className}`}
      >
        <Image
          src={BRAND.logoImageUrl}
          alt={BRAND.fullName}
          fill
          sizes={`${s.imgPx}px`}
          className="object-contain p-1"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative ${s.wrapper} bg-gradient-to-tr from-cyan-500 to-violet-600 p-[1px] shadow-md shadow-cyan-500/20 flex-shrink-0 ${className}`}
    >
      <div className={`w-full h-full bg-background ${s.inner} flex items-center justify-center`}>
        <span
          className={`font-heading font-black text-transparent bg-clip-text bg-gradient-to-br from-cyan-400 to-violet-400 ${s.text}`}
        >
          {BRAND.logoInitials}
        </span>
      </div>
    </div>
  );
}

interface BrandLogoProps {
  size?: "sm" | "md";
  showTagline?: boolean;
}

/**
 * Full horizontal brand lockup (Badge + Primary/Secondary Company Name).
 */
export function BrandLogo({ size = "md", showTagline = false }: BrandLogoProps) {
  return (
    <div className="flex items-center gap-3 group flex-shrink-0">
      <BrandBadge
        size={size}
        className="group-hover:shadow-cyan-500/40 transition-shadow"
      />
      <div className="flex flex-col">
        <span
          className={`font-heading font-black tracking-tight leading-tight text-foreground flex items-center gap-1 ${
            size === "md" ? "text-lg sm:text-xl" : "text-lg"
          }`}
        >
          {BRAND.primaryName}{" "}
          <span className="text-cyan-400 font-normal">{BRAND.secondaryName}</span>
        </span>
        {showTagline && (
          <span className="text-[10px] tracking-wider text-muted-foreground uppercase font-medium">
            {BRAND.locationTagline}
          </span>
        )}
      </div>
    </div>
  );
}

