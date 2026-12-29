type Direction = "IN" | "OUT";

/** Common ADMS punch states, including Frappe-compatible break and overtime states. */
export function decodePunchDirection(rawStatus: number): Direction | null {
  if (rawStatus === 0 || rawStatus === 3 || rawStatus === 4) return "IN";
  if (rawStatus === 1 || rawStatus === 2 || rawStatus === 5) return "OUT";
  return null;
}

export function createPunchDirectionResolver(config: {
  allowedIds?: string;
  entryIds?: string;
  exitIds?: string;
}) {
  const parseIds = (value?: string) => (value ?? "").split(",").map((id) => id.trim()).filter(Boolean);
  const entry = new Set(parseIds(config.entryIds));
  const exit = new Set(parseIds(config.exitIds));
  const allowed = new Set([...parseIds(config.allowedIds), ...entry, ...exit]);

  if (!allowed.size) throw new Error("Configure the venue's punch devices.");
  if ([...entry].some((id) => exit.has(id))) {
    throw new Error("Assign each directional reader to either entry or exit.");
  }

  return (deviceId: string, rawStatus: number): Direction | null => {
    if (!allowed.has(deviceId)) return null;
    if (entry.has(deviceId)) return "IN";
    if (exit.has(deviceId)) return "OUT";
    return decodePunchDirection(rawStatus);
  };
}
