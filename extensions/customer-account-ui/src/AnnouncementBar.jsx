import '@shopify/ui-extensions/preact';
import { render } from 'preact';

export default async () => {
  console.log("Announcement extension mounted!");
  render(<Extension />, document.body);
};

function Extension() {
     return "Announcement Bar";
}
