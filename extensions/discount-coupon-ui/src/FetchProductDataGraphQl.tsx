import "@shopify/ui-extensions/checkout/preact";
import { render } from "preact";
import { useState, useEffect } from "preact/hooks";
import { useCartLines } from "@shopify/ui-extensions/checkout/preact";

export default function () {
  render(<Extension />, document.body);
}

function Extension() {
  const { query } = shopify;
  const cartLines = useCartLines();
  const [productsWithTags, setProductsWithTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasNiharikaTag, setHasNiharikaTag] = useState(false);

  useEffect(() => {
    if (cartLines && cartLines.length > 0) {
      fetchProductDetails();
    } else {
      setLoading(false);
    }
  }, [cartLines]);

  async function fetchProductDetails() {
    setLoading(true);
    try {
      // Extract product IDs from cart lines
      const productIds = cartLines.map((line) => line.merchandise.product.id);
      
      // Remove duplicates
      const uniqueProductIds = [...new Set(productIds)];

      // Fetch product details with tags
      const { data } = await query(
        `query ($ids: [ID!]!) {
          nodes(ids: $ids) {
            ... on Product {
              id
              title
              tags
            }
          }
        }`,
        {
          variables: { ids: uniqueProductIds },
        }
      );
/** @type {{ nodes?: any[] }} */
      const typedData = data;
      const products = typedData.nodes || [];
      // const products = data.nodes || [];
      // const products = (data as any).nodes || [];
      setProductsWithTags(products);

      // Check if any product has the "Niharika" tag
      const hasTag = products.some((product) =>
        product.tags.some((tag) => tag.toLowerCase() === "niharika")
      );
      setHasNiharikaTag(hasTag);
    } catch (error) {
      console.error("Error fetching product details:", error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <s-stack gap="base">
        <s-skeleton-paragraph />
      </s-stack>
    );
  }

  // Find products with Niharika tag for display
  const niharikaProducts = productsWithTags.filter((product) =>
    product.tags.some((tag) => tag.toLowerCase() === "niharika")
  );

  return (
    <s-stack gap="base">
      {hasNiharikaTag && (
        <s-banner tone="info">
          <s-stack gap="small-100">
            <s-text type="strong">Special Products in Your Cart</s-text>
            <s-text>
              You have Niharika collection items in your cart.
              {niharikaProducts.length > 0 && (
                <s-text>
                  {" "}Products: {niharikaProducts.map(p => p.title).join(", ")}
                </s-text>
              )}
            </s-text>
          </s-stack>
        </s-banner>
      )}

      {/* Display cart line details for reference */}
      {cartLines.map((line) => {
        const productData = productsWithTags.find(
          (p) => p.id === line.merchandise.product.id
        );
        
        return (
          <s-stack key={line.id} gap="small-100">
            <s-text type="strong">{line.merchandise.title}</s-text>
            <s-text color="subdued">
              Qty: {line.quantity} | Price: {line.cost.totalAmount.amount}{" "}
              {line.cost.totalAmount.currencyCode}
            </s-text>
            {productData && productData.tags.length > 0 && (
              <s-text color="subdued" >
                Tags: {productData.tags.join(", ")}
              </s-text>
            )}
          </s-stack>
        );
      })}
    </s-stack>
  );
}