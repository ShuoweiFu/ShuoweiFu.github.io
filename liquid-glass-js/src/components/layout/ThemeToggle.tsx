import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTheme } from "@/lib/theme"

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const next = theme === "dark" ? "浅色" : "深色"
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={`切换到${next}模式`}
      title={`切换到${next}模式`}
      data-testid="theme-toggle"
    >
      {theme === "dark" ? <Sun /> : <Moon />}
    </Button>
  )
}
