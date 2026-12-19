import { useEffect } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { ModeSwitch } from "@/components/layout/Header"
import { ModeProvider } from "@/lib/mode"

function ModeShell({ mode, children }: { mode: "user" | "dev"; children: React.ReactNode }) {
  useEffect(() => {
    try {
      localStorage.setItem("liquid-glass-site-mode", mode)
    } catch {
      /* ignore */
    }
  }, [mode])
  return <ModeProvider key={mode}>{children}</ModeProvider>
}

const meta = {
  title: "liquid-glass-js/ModeSwitch",
  component: ModeSwitch,
  parameters: { layout: "centered" },
  decorators: [
    (Story, context) => (
      <ModeShell mode={(context.parameters.mode as "user" | "dev") ?? "user"}>
        <Story />
      </ModeShell>
    ),
  ],
} satisfies Meta<typeof ModeSwitch>

export default meta
type Story = StoryObj<typeof meta>

export const UserMode: Story = { parameters: { mode: "user" } }

export const DeveloperMode: Story = { parameters: { mode: "dev" } }
