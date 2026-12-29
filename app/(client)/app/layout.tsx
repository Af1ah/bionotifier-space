import type { ReactNode } from "react";
import { SpaceData } from "@/lib/data/space";
import { SpaceShell } from "@/components/SpaceShell";

export default function ClientLayout({ children }: { children: ReactNode }) {
  return <SpaceShell role="client"><SpaceData scope="client">{children}</SpaceData></SpaceShell>;
}
