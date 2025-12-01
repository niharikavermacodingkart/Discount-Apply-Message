import '@shopify/ui-extensions';

//@ts-ignore
declare module './src/AnnouncementBar.jsx' {
  const shopify: import('@shopify/ui-extensions/customer-account.order-status.announcement.render').Api;
  const globalThis: { shopify: typeof shopify };
}
