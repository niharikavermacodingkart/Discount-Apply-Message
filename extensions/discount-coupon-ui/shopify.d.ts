import '@shopify/ui-extensions';

//@ts-ignore
declare module './src/Discount.jsx' {
  const shopify: import('@shopify/ui-extensions/purchase.checkout.cart-line-list.render-after').Api;
  const globalThis: { shopify: typeof shopify };
}
