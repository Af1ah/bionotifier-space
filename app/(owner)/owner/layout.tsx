import type { ReactNode } from "react";
import { SpaceData } from "@/lib/data/space";
import { SpaceShell } from "@/components/SpaceShell";

export default function OwnerLayout({ children }: { children: ReactNode }) {
  return <SpaceShell role="owner"><SpaceData scope="owner">{children}</SpaceData></SpaceShell>;
}
