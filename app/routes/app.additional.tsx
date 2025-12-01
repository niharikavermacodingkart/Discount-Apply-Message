import { useFetcher } from "react-router";
import { useEffect } from "react";
import Papa from "papaparse";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";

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
  console.log("➡️ ACTION HIT: CSV Upload triggered");

  const { admin } = await authenticate.admin(request);
  console.log("✔ Admin authenticated");

  const formData = await request.formData();
  const file = formData.get("file") as File;

  if (!file) {
    console.log("❌ No file found in request");
    return { error: "CSV file missing" };
  }

  console.log("📄 File received:", file.name);

  // Read CSV
  const csvText = await file.text();
  console.log("📄 CSV text length:", csvText.length);

  const parsed = Papa.parse(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.trim().toLowerCase(),
  });

  console.log("🧩 PapaParse result:", parsed);

  const rows = parsed.data as any[];
  console.log(`📊 Total rows detected: ${rows.length}`);

  if (rows.length === 0) {
    return { error: "CSV file is empty" };
  }

  const results = [];
  const errors = [];

  // Loop each row
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    console.log(`\n🔍 Processing row ${i + 1}:`, row);

    if (!row || Object.keys(row).every(key => !row[key])) {
      console.log(`⚠ Row ${i + 1} skipped (empty)`);
      continue;
    }

    const title = row.title?.trim() || "";
    const description = row.description?.trim() || "";
   const imageUrl =
  row.image?.trim() ||
  row.image?.trim() ||
  row.image?.trim() || // ✅ YEH LINE ADD KAREIN
  "";

    if (!title) {
      console.log(`❌ Row ${i + 1} missing title`);
      errors.push({ row: i + 1, error: "Title is required" });
      continue;
    }

    if (!imageUrl) {
      console.log(`❌ Row ${i + 1} missing image`);
      errors.push({ row: i + 1, error: "Image URL is required" });
      continue;
    }

    console.log(`⬆️ Sending GraphQL for row ${i + 1}`);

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
              type: "dummy",
              fields: [
                { key: "title", value: title },
                { key: "description", value: description },
                { key: "image", value: imageUrl }
              ]
            }
          }
        }
      );

      const json = await response.json();

      console.log(`📥 GraphQL Response row ${i + 1}:`, json);

      if (json.data?.metaobjectCreate?.userErrors?.length > 0) {
        const msg = json.data.metaobjectCreate.userErrors
          .map((e: any) => e.message)
          .join(", ");

        console.log(`❌ GraphQL UserErrors row ${i + 1}:`, msg);
        errors.push({ row: i + 1, error: msg });
      } else {
        console.log(`✔ Metaobject created row ${i + 1}`);
        results.push({
          row: i + 1,
          id: json.data.metaobjectCreate.metaobject.id,
          handle: json.data.metaobjectCreate.metaobject.handle,
        });
      }
    } catch (err: any) {
      console.log(`🔥 Error while creating row ${i + 1}`, err);
      errors.push({
        row: i + 1,
        error: err.message || "Unknown error",
      });
    }
  }

  console.log("\n📦 FINAL UPLOAD SUMMARY");
  console.log("✔ Success:", results.length);
  console.log("❌ Failures:", errors.length);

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

  const isLoading =
    fetcher.state === "submitting" || fetcher.state === "loading";

  return (
    <s-page heading="Bulk Metaobject Upload">
      <s-section>
        <s-box padding="base" background="subdued" borderRadius="base">
          <s-stack direction="block">
            <p><strong>CSV Format Instructions:</strong></p>
            <p>Your CSV must have these columns (case-insensitive):</p>
            <ul>
              <li><code>title</code> - Required</li>
              <li><code>description</code> - Optional</li>
              <li><code>image</code> - Required</li>
            </ul>
            <p>Example:</p>
            <pre style={{ fontSize: "12px", background: "#fff", padding: "8px", borderRadius: "4px" }}>
title,description,image
Product 1,This is description,https://example.com/image1.jpg
Product 2,Another description,https://example.com/image2.jpg
            </pre>
          </s-stack>
        </s-box>

        <fetcher.Form
          method="post"
          encType="multipart/form-data"
          style={{ marginBottom: "20px" }}
        >
          <s-stack direction="block" gap="base">
            <input
              type="file"
              name="file"
              accept=".csv"
              required
              style={{
                padding: "10px",
                border: "1px solid #ccc",
                borderRadius: "8px",
              }}
            />

            <s-button type="submit" {...(isLoading ? { loading: true } : {})}>
              {isLoading ? "Uploading..." : "Upload CSV"}
            </s-button>
          </s-stack>
        </fetcher.Form>

        {fetcher.data?.uploaded !== undefined && (
          <s-box padding="base" borderRadius="base" >
            <s-stack direction="block" >
              <p><strong>✓ Upload Complete</strong></p>
              <p>Total rows in CSV: {fetcher.data.total}</p>
              <p>Successfully created: {fetcher.data.uploaded}</p>
              {fetcher.data.errors && (
                <p>Failed: {fetcher.data.errors.length}</p>
              )}
            </s-stack>
          </s-box>
        )}

        {fetcher.data?.errors && fetcher.data.errors.length > 0 && (
          <s-box padding="base"  borderRadius="base" >
            <s-stack direction="block" >
              <p><strong>⚠ Errors Found:</strong></p>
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
            <p><strong>Created Metaobjects:</strong></p>
            <div style={{ maxHeight: "400px", overflow: "auto", marginTop: "10px" }}>
              <pre style={{ whiteSpace: "pre-wrap", fontSize: "12px" }}>
                {JSON.stringify(fetcher.data.items, null, 2)}
              </pre>
            </div>
          </s-box>
        )}

        {fetcher.data?.error && (
          <s-box padding="base"  borderRadius="base">
            <p><strong>Error:</strong> {fetcher.data.error}</p>
          </s-box>
        )}
      </s-section>
    </s-page>
  );
}