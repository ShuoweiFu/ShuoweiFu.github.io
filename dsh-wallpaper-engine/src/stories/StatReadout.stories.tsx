import type { Meta, StoryObj } from "@storybook/react-vite"
import { StatReadout } from "@/components/common/StatReadout"

const meta = {
  title: "dsh-wallpaper-engine/StatReadout",
  component: StatReadout,
  parameters: { layout: "centered" },
  args: {
    label: "当前帧时间",
    value: "10.4",
    unit: "ms",
    hint: "预算 16.7 ms",
  },
} satisfies Meta<typeof StatReadout>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Accent: Story = {
  args: { label: "局部亮度 L", value: "0.640", hint: "高于交叉点 0.179", tone: "accent" },
}

export const Warning: Story = {
  args: { label: "当前帧时间", value: "21.3", unit: "ms", hint: "超出预算 ×1.15", tone: "warn" },
}
