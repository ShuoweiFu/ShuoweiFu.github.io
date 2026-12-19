/**
 * Lightweight registry of the current experiment parameters.
 * The dev-mode "复制给 AI 的调试信息" button reads this snapshot and exports JSON.
 */
export interface LabSnapshot {
  schema: "dsh-wallpaper-engine-site/debug@1"
  exportedAt: string
  pluginVersion: string
  route: string
  experiments: Record<string, unknown>
}

const params = new Map<string, unknown>()

export function setLabParams(id: string, value: unknown) {
  params.set(id, value)
}

export function clearLabParams(id: string) {
  params.delete(id)
}

export function getLabSnapshot(pluginVersion: string): LabSnapshot {
  return {
    schema: "dsh-wallpaper-engine-site/debug@1",
    exportedAt: new Date().toISOString(),
    pluginVersion,
    route: typeof window !== "undefined" ? window.location.hash || "#/" : "#/",
    experiments: Object.fromEntries(params.entries()),
  }
}

/** Copy helper used by the dev button; safe to call before any experiment mounts. */
export async function copyDebugInfo(pluginVersion: string): Promise<string> {
  const snapshot = getLabSnapshot(pluginVersion)
  const text = JSON.stringify(snapshot, null, 2)
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const area = document.createElement("textarea")
    area.value = text
    area.setAttribute("readonly", "")
    area.style.position = "fixed"
    area.style.opacity = "0"
    document.body.appendChild(area)
    area.select()
    document.execCommand("copy")
    document.body.removeChild(area)
  }
  return text
}
