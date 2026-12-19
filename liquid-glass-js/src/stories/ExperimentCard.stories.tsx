import { useEffect } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { ExperimentCard } from "@/components/common/ExperimentCard"
import { StatReadout } from "@/components/common/StatReadout"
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
  title: "liquid-glass-js/ExperimentCard",
  component: ExperimentCard,
  parameters: { layout: "padded" },
  decorators: [
    (Story, context) => (
      <div className="mx-auto max-w-2xl">
        <ModeShell mode={(context.parameters.mode as "user" | "dev") ?? "user"}>
          <Story />
        </ModeShell>
      </div>
    ),
  ],
  args: {
    id: "sample",
    index: "00",
    title: "示例实验卡片",
    mono: "SAMPLE / PRINCIPLE",
    principle: "一句话说明这个实验背后的原理。",
    conclusion: "一句结论：应该记住什么。",
    readout: (
      <div className="grid grid-cols-2 gap-3">
        <StatReadout label="读数 A" value="7.4" unit=":1" tone="accent" />
        <StatReadout label="读数 B" value="0.42" hint="模拟值" />
      </div>
    ),
    dev: {
      formula: "contrast = (L1 + 0.05) / (L2 + 0.05)",
      pseudocode: "decideInk(lum) -> 'dark' | 'light'",
      sources: ["client/src/05-ink.js"],
      notes: ["开发者模式下这张卡片多出可折叠的开发者视角。"],
    },
    children: (
      <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        交互演示区域
      </div>
    ),
  },
} satisfies Meta<typeof ExperimentCard>

export default meta
type Story = StoryObj<typeof meta>

export const UserMode: Story = { parameters: { mode: "user" } }

export const DeveloperMode: Story = { parameters: { mode: "dev" } }
