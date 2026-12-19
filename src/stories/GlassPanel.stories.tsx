import type { Meta, StoryObj } from "@storybook/react-vite"
import { GlassBackdrop, GlassPanel } from "@/components/common/GlassPanel"

const meta = {
  title: "DSH Theme Engine/GlassPanel",
  component: GlassPanel,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <GlassBackdrop className="w-[420px] p-7">
        <Story />
      </GlassBackdrop>
    ),
  ],
  args: {
    eyebrow: "LIQUID GLASS · ADAPTIVE INK",
    title: "桌面在玻璃后面",
    children: "玻璃后面是真实桌面：图标、被 DSH 压住的编辑器与浏览器，按屏幕坐标 1:1 映射进来。",
    footer: (
      <>
        <span>7.2:1 · WCAG AA</span>
        <span className="text-[#22d3ee]">INK AUTO</span>
      </>
    ),
  },
} satisfies Meta<typeof GlassPanel>

export default meta
type Story = StoryObj<typeof meta>

export const DarkGlass: Story = { args: { tone: "dark" } }

export const LightGlass: Story = { args: { tone: "light" } }
