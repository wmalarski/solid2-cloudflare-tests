import { createJSXDecorator, type Preview } from "storybook-solidjs-vite";
import "../src/storybook.css";

const withTheme = createJSXDecorator((Story) => (
  <div data-theme="forest" class="p-4">
    <Story />
  </div>
));

const preview: Preview = {
  decorators: [withTheme],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    layout: "padded",
  },
};

export default preview;
