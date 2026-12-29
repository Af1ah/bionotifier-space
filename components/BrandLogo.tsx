"use client";

import Image from "next/image";

interface BrandLogoProps {
  variant?: "horizontal" | "symbol";
  height?: number;
}

export function BrandLogo({ variant = "horizontal", height = 28 }: BrandLogoProps) {
  if (variant === "symbol") {
    return (
      <>
        <Image
          src="/brand/BioNotifier-symbol-amber-on-light.svg"
          alt="BioNotifier"
          width={height}
          height={height}
          className="bn-logo-light"
          priority
        />
        <Image
          src="/brand/BioNotifier-symbol-amber-on-dark.svg"
          alt="BioNotifier"
          width={height}
          height={height}
          className="bn-logo-dark"
          priority
        />
      </>
    );
  }

  const width = Math.round(height * 5.6);
  return (
    <>
      <Image
        src="/brand/BioNotifier-horizontal-amber-on-light.svg"
        alt="BioNotifier Space"
        width={width}
        height={height}
        className="bn-logo-light"
        style={{ width: "auto", height }}
        priority
      />
      <Image
        src="/brand/BioNotifier-horizontal-amber-on-dark.svg"
        alt="BioNotifier Space"
        width={width}
        height={height}
        className="bn-logo-dark"
        style={{ width: "auto", height }}
        priority
      />
    </>
  );
}
