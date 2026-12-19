import type { Meta, StoryObj } from "@storybook/react-vite"
import { GlassBackdrop, GlassPanel } from "@/components/common/GlassPanel"

const meta = {
  title: "dsh-wallpaper-engine/GlassPanel",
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
    title: "把 Wallpaper Engine 壁纸带进任何 Web 界面",
    children: "域扭曲、指针涟漪、色散、焦散与扫光都在片元着色器里实时计算；WebGL2 即可运行。",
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
