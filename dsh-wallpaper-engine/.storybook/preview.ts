import type { Preview } from "@storybook/react-vite"
import "@fontsource-variable/inter"
import "@fontsource-variable/jetbrains-mono"
import "../src/index.css"

/**
 * Storybook preview: load the site's design tokens, Tailwind entry and local
 * fonts so stories render exactly like the live pages.
 */
const preview: Preview = {
  parameters: {
    layout: "centered",
    backgrounds: { disable: true },
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
  },
}

export default preview
