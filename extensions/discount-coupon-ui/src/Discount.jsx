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
  const discountCodes = useDiscountCodes();
  const [productsWithTags, setProductsWithTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasEligibleProduct, setHasEligibleProduct] = useState(false);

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

      // Check if any product is eligible for discount (has specific tag)
      const hasEligible = products.some((product) =>
        isProductEligibleForDiscount(product)
      );
      setHasEligibleProduct(hasEligible);
    } catch (error) {
      console.error("Error fetching product details:", error);
    } finally {
      setLoading(false);
    }
  }

  // Function to check if a product is eligible for discount
  function isProductEligibleForDiscount(product) {
    if (!product || !product.tags) return false;
    
    // Define the tags that make a product eligible for discount
    const eligibleTags = [
      "niharika", 
      "discount-eligible"

      // Add any other tags that should make the product eligible
    ];
    
    return product.tags.some(tag => 
      eligibleTags.includes(tag.toLowerCase())
    );
  }

  // Check if discount is applied to the cart
  const isDiscountApplied = discountCodes && discountCodes.length > 0;

  // Check if we should show discount message
  // Only show if: eligible products exist AND no discount is applied AND not loading
  const showDiscountMessage = hasEligibleProduct && !isDiscountApplied && !loading;

  // Get eligible products for display
  const eligibleProducts = productsWithTags.filter(product => 
    isProductEligibleForDiscount(product)
  );

  if (loading) {
    return (
      <s-stack gap="base">
        <s-skeleton-paragraph />
      </s-stack>
    );
  }

  return (
    <s-stack gap="base">
      {/* Show discount message only for eligible products when no discount applied */}
      {showDiscountMessage && (
        <s-banner tone="warning">
          <s-stack gap="small-100">
            <s-text type="strong">Discount Available!</s-text>
            <s-text>
              Please enter the applicable discount coupon code to get special pricing 
              on {eligibleProducts.length > 0 ? eligibleProducts.map(p => p.title).join(", ") : "eligible products"}.
            </s-text>
          </s-stack>
        </s-banner>
      )}

      {/* Show success message if discount is applied and there are eligible products */}
      {hasEligibleProduct && isDiscountApplied && (
        <s-banner tone="success">
          <s-stack gap="small-100">
            <s-text type="strong">Discount Applied! 🎉</s-text>
            <s-text>
              Your discount has been successfully applied to eligible products.
            </s-text>
          </s-stack>
        </s-banner>
      )}

      {/* Debug information (optional - remove in production) */}
      {/* <s-text size="small" color="subdued">
        Eligible Products: {eligibleProducts.length}, 
        Discount Applied: {isDiscountApplied ? 'Yes' : 'No'},
        Show Message: {showDiscountMessage ? 'Yes' : 'No'}
      </s-text> */}
    </s-stack>
  );
}