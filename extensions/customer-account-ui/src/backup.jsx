import {
  reactExtension,
  useApi,
// @ts-ignore
} from '@shopify/ui-extensions-react/customer-account';

// 1. Choose an extension target
export default reactExtension(
  'customer-account.order-status.announcement.render',
  () => <Extension />,
);

function Extension() {
  // 2. Use the extension API to gather context from the shop
  const {shop} = useApi();

  // 3. Render a UI using custom elements
  return (
    <s-banner>
      <s-text>Check our latest offers</s-text>
      <s-link
        // @ts-ignore
        overlay={
          <s-modal
            title="Tell us about your shopping experience"
            // @ts-ignore
            padding
          >
            <s-stack>
              <s-text>
                We'd love to hear about your
                shopping experience at {shop.name}
              </s-text>
              <s-text-field
               
                label="How can we make your shopping experience better?"
              ></s-text-field>
              <s-button>Submit</s-button>
            </s-stack>
          </s-modal>
        }
      >
        Fill out the survey
      </s-link>
    </s-banner>
  );
}