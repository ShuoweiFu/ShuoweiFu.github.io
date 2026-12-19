import type { Meta, StoryObj } from "@storybook/react-vite"
import { CodeBlock, CommandBox } from "@/components/common/CodeBlock"

const meta = {
  title: "dsh-wallpaper-engine/CodeBlock",
  component: CodeBlock,
  parameters: { layout: "padded" },
  args: {
    title: "quickstart.js",
    lang: "js",
    code: 'import { registerWallpaperHost } from "./src/host/routes.js";\nregisterWallpaperHost(ctx.webServer, { basePath: "/wallpaper-engine" });',
  },
  decorators: [
    (Story) => (
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        <Story />
        <CommandBox command="npm run host" />
      </div>
    ),
  ],
} satisfies Meta<typeof CodeBlock>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
