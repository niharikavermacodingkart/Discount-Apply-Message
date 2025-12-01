import "@shopify/ui-extensions/checkout/preact";
import { render } from "preact";
import { useState, useEffect } from "preact/hooks";
import { useCartLines, useAppliedGiftCards, useDiscountCodes } from "@shopify/ui-extensions/checkout/preact";

export default function () {
  render(<Extension />, document.body);
}

function Extension() {
  const { query } = shopify;
  const cartLines = useCartLines();
  const appliedGiftCards = useAppliedGiftCards();
  const discountCodes = useDiscountCodes();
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

  // Check if discount is applied to the cart
  const isDiscountApplied = discountCodes && discountCodes.length > 0;

  // Filter cart lines to only show those with Niharika tag
  const niharikaCartLines = cartLines.filter((line) => {
    const productData = productsWithTags.find(
      (p) => p.id === line.merchandise.product.id
    );
    return productData && productData.tags.some((tag) => tag.toLowerCase() === "niharika");
  });

  // Find products with Niharika tag for the banner
  const niharikaProducts = productsWithTags.filter((product) =>
    product.tags.some((tag) => tag.toLowerCase() === "niharika")
  );

  // Check if there are Niharika products but no discount applied
  const showDiscountMessage = hasNiharikaTag && !isDiscountApplied && !loading;

  if (loading) {
    return (
      <s-stack gap="base">
        <s-skeleton-paragraph />
      </s-stack>
    );
  }

  return (
    <s-stack gap="base">
      {hasNiharikaTag && (
        <s-banner tone="info">
          <s-stack gap="small-100">
            <s-text type="strong">Special Products in Your Cart</s-text>
            <s-text>
              You have Niharika tag items in your cart.
              {niharikaProducts.length > 0 && (
                <s-text>
                  {" "}Products: {niharikaProducts.map(p => p.title).join(", ")}
                </s-text>
              )}
            </s-text>
          </s-stack>
        </s-banner>
      )}

      {/* Show discount message if Niharika products exist but no discount applied */}
      {showDiscountMessage && (
        <s-banner tone="warning">
          <s-stack gap="small-100">
            <s-text type="strong">Discount Available!</s-text>
            <s-text>
              Please enter the applicable discount coupon code to get special pricing 
              on your Niharika collection items.
            </s-text>
          </s-stack>
        </s-banner>
      )}

      {/* Show success message if discount is applied */}
      {hasNiharikaTag && isDiscountApplied && (
        <s-banner tone="success">
          <s-stack gap="small-100">
            <s-text type="strong">Discount Applied! 🎉</s-text>
            <s-text>
              Your discount has been successfully applied to Niharika collection items.
            </s-text>
          </s-stack>
        </s-banner>
      )}

      {/* Display Niharika products information */}
      {niharikaCartLines.map((line) => {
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
              <s-text color="subdued">
                Tags: {productData.tags.join(", ")}
              </s-text>
            )}
          </s-stack>
        );
      })}

      {/* Show message if no Niharika products in cart */}
      {!loading && niharikaCartLines.length === 0 && (
        <s-text color="subdued">No special products in your cart.</s-text>
      )}

      {/* Debug information (optional - remove in production) */}
      {/* <s-text size="small" color="subdued">
        Debug: Discount Applied: {isDiscountApplied ? 'Yes' : 'No'}, 
        Niharika Products: {niharikaCartLines.length}
      </s-text> */}
    </s-stack>
  );
}