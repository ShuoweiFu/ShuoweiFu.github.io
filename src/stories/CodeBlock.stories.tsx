import type { Meta, StoryObj } from "@storybook/react-vite"
import { CodeBlock, CommandBox } from "@/components/common/CodeBlock"

const meta = {
  title: "DSH Theme Engine/CodeBlock",
  component: CodeBlock,
  parameters: { layout: "padded" },
  args: {
    title: "install.ps1",
    lang: "powershell",
    code: 'npm pack dsh-theme-engine\nplugin_manager install_bundle target="<npm pack 生成的 .tgz>"',
  },
  decorators: [
    (Story) => (
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        <Story />
        <CommandBox command="npm pack dsh-theme-engine" />
      </div>
    ),
  ],
} satisfies Meta<typeof CodeBlock>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
