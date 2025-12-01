import { useFetcher } from "react-router";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
//import { authenticate } from "../shopify.server";
import {authenticate} from "../shopify.server"
// ------------------------------
// LOADER
// ------------------------------
export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};
// ------------------------------
// ACTION: Parse CSV → Create Metaobjects
// ------------------------------
export const action = async ({ request }: ActionFunctionArgs) => {
  console.log(":arrow_right: ACTION HIT: CSV Upload triggered");
  const { admin } = await authenticate.admin(request);
  console.log(":heavy_check_mark: Admin authenticated");
  const formData = await request.formData();
  const file = formData.get("file") as File;
  if (!file) {
    console.log(":x: No file found in request");
    return { error: "CSV file missing" };
  }
  console.log(":page_facing_up: File received:", file.name);
  // Read CSV
  const csvText = await file.text();
  console.log(":page_facing_up: CSV text length:", csvText.length);
  // Manual CSV parsing
  const lines = csvText.split('\n').filter(line => line.trim());
  if (lines.length === 0) {
    return { error: "CSV file is empty" };
  }
  // Get headers from first line
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/"/g, ''));
  console.log(":clipboard: Headers:", headers);
  const rows = [];
  // Parse each data row
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const values: string[] = [];
    let currentValue = '';
    let insideQuotes = false;
    // Handle CSV with quoted values
    for (let j = 0; j < line.length; j++) {
      const char = line[j];
      if (char === '"') {
        insideQuotes = !insideQuotes;
      } else if (char === ',' && !insideQuotes) {
        values.push(currentValue.trim());
        currentValue = '';
      } else {
        currentValue += char;
      }
    }
    values.push(currentValue.trim()); // Push last value
    // Create object from headers and values
    const rowObj: any = {};
    headers.forEach((header, index) => {
      rowObj[header] = values[index] || '';
    });
    rows.push(rowObj);
  }
  console.log(`:bar_chart: Total rows detected: ${rows.length}`);
  if (rows.length === 0) {
    return { error: "No data rows found in CSV" };
  }
  const results = [];
  const errors = [];
  // Loop each row
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    console.log(`\n:mag: Processing row ${i + 1}:`, row);
    if (!row || Object.keys(row).every(key => !row[key])) {
      console.log(`:warning: Row ${i + 1} skipped (empty)`);
      continue;
    }
    // Extract all fields
    const customerName = row.customer_name?.trim() || row.customername?.trim() || "";
    const stars = row.stars?.trim() || "";
    const title = row.title?.trim() || "";
    const description = row.description?.trim() || "";
    const galleryImages = row.gallery_images?.trim() || row.galleryimages?.trim() || "";
    // Validation
    if (!customerName) {
      console.log(`:x: Row ${i + 1} missing customer name`);
      errors.push({ row: i + 1, error: "Customer name is required" });
      continue;
    }
    if (!stars) {
      console.log(`:x: Row ${i + 1} missing stars`);
      errors.push({ row: i + 1, error: "Stars rating is required" });
      continue;
    }
    if (!title) {
      console.log(`:x: Row ${i + 1} missing title`);
      errors.push({ row: i + 1, error: "Title is required" });
      continue;
    }
    console.log(`:arrow_up: Sending GraphQL for row ${i + 1}`);
    try {
      const response = await admin.graphql(
        `#graphql
          mutation CreateMetaobject($input: MetaobjectCreateInput!) {
            metaobjectCreate(metaobject: $input) {
              metaobject {
                id
                handle
              }
              userErrors {
                field
                message
              }
            }
          }`,
        {
          variables: {
            input: {
              type: "customer_review",
              fields: [
                { key: "customer_name", value: customerName },
                { key: "stars", value: stars },
                { key: "title", value: title },
                { key: "description", value: description },
                { key: "gallery_images", value: galleryImages }
              ]
            }
          }
        }
      );
      const json = await response.json();
      console.log(`:inbox_tray: GraphQL Response row ${i + 1}:`, json);
      if (json.data?.metaobjectCreate?.userErrors?.length > 0) {
        const msg = json.data.metaobjectCreate.userErrors
          .map((e: any) => e.message)
          .join(", ");
        console.log(`:x: GraphQL UserErrors row ${i + 1}:`, msg);
        errors.push({ row: i + 1, error: msg });
      } else {
        console.log(`:heavy_check_mark: Metaobject created row ${i + 1}`);
        results.push({
          row: i + 1,
          id: json.data.metaobjectCreate.metaobject.id,
          handle: json.data.metaobjectCreate.metaobject.handle,
        });
      }
    } catch (err: any) {
      console.log(`:fire: Error while creating row ${i + 1}`, err);
      errors.push({
        row: i + 1,
        error: err.message || "Unknown error",
      });
    }
  }
  console.log("\n:package: FINAL UPLOAD SUMMARY");
  console.log(":heavy_check_mark: Success:", results.length);
  console.log(":x: Failures:", errors.length);
  return {
    uploaded: results.length,
    items: results,
    errors: errors.length > 0 ? errors : null,
    total: rows.length,
  };
};
// ------------------------------
// FRONTEND UI
// ------------------------------
export default function MetaobjectUpload() {
  const fetcher = useFetcher();
  const isLoading = fetcher.state === "submitting" || fetcher.state === "loading";
  return (
    <s-page heading="Bulk Customer Review Upload">
      <s-section>
        <s-box padding="base" background="subdued" borderRadius="base">
          <s-stack direction="block">
            <p><strong>CSV Format Instructions:</strong></p>
            <p>Your CSV must have these columns (case-insensitive):</p>
            <ul>
              <li><code>customer_name</code> - Required (Customer's name)</li>
              <li><code>stars</code> - Required (Rating: 1-5)</li>
              <li><code>title</code> - Required (Review title)</li>
              <li><code>description</code> - Optional (Review description)</li>
              <li><code>gallery_images</code> - Optional (Comma-separated image URLs)</li>
            </ul>
            <p>Example:</p>
            <pre style={{ fontSize: "12px", background: "#fff", padding: "8px", borderRadius: "4px" }}>
customer_name,stars,title,description,gallery_images
John Smith,5,Amazing Product!,I absolutely love this product,https://example.com/img1.jpg%7Chttps://example.com/img2.jpg
Sarah Johnson,4,Great value,Good quality for the price,https://example.com/img3.jpg
            </pre>
            <p><strong>Note:</strong> For multiple images, separate URLs with pipe (|) character.</p>
          </s-stack>
        </s-box>
        <fetcher.Form method="post" encType="multipart/form-data" style={{ marginBottom: "20px" }}>
          <s-stack direction="block" gap="base">
            <input
              type="file"
              name="file"
              accept=".csv"
              required
              style={{ padding: "10px", border: "1px solid #ccc", borderRadius: "8px" }}
            />
            <s-button type="submit" {...(isLoading ? { loading: true } : {})}>
              {isLoading ? "Uploading..." : "Upload Reviews CSV"}
            </s-button>
          </s-stack>
        </fetcher.Form>
        {fetcher.data?.uploaded !== undefined && (
          <s-box padding="base" borderRadius="base">
            <s-stack direction="block">
              <p><strong>✓ Upload Complete</strong></p>
              <p>Total rows in CSV: {fetcher.data.total}</p>
              <p>Successfully created: {fetcher.data.uploaded}</p>
              {fetcher.data.errors && <p>Failed: {fetcher.data.errors.length}</p>}
            </s-stack>
          </s-box>
        )}
        {fetcher.data?.errors && fetcher.data.errors.length > 0 && (
          <s-box padding="base" borderRadius="base">
            <s-stack direction="block">
              <p><strong>:warning: Errors Found:</strong></p>
              <div style={{ maxHeight: "200px", overflow: "auto" }}>
                {fetcher.data.errors.map((err: any, idx: number) => (
                  <p key={idx}>Row {err.row}: {err.error}</p>
                ))}
              </div>
            </s-stack>
          </s-box>
        )}
        {fetcher.data?.items && fetcher.data.items.length > 0 && (
          <s-box padding="base" background="subdued" borderRadius="base">
            <p><strong>Created Review Metaobjects:</strong></p>
            <div style={{ maxHeight: "400px", overflow: "auto", marginTop: "10px" }}>
              <pre style={{ whiteSpace: "pre-wrap", fontSize: "12px" }}>
                {JSON.stringify(fetcher.data.items, null, 2)}
              </pre>
            </div>
          </s-box>
        )}
        {fetcher.data?.error && (
          <s-box padding="base" borderRadius="base">
            <p><strong>Error:</strong> {fetcher.data.error}</p>
          </s-box>
        )}
      </s-section>
    </s-page>
  );
}