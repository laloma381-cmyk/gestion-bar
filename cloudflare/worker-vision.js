const ALLOWED_ORIGINS = new Set(["https://laloma381-cmyk.github.io"]);
const CATEGORIES = ["Cerveza","Refrescos","Agua","Vino Tinto","Vino Blanco","Tinto de Verano","Whisky Primera Marca","whisky","Ginebra Primera Marca","Ginebra","Ron Primera Marca","Ron","Varios"];

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://laloma381-cmyk.github.io",
    "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
function normalizeCategory(value) {
  const text = String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/beer|cerveza|lager|ale|pilsner/.test(text)) return "Cerveza";
  if (/water|agua|mineral/.test(text)) return "Agua";
  if (/wine|vino.*red|vino tinto/.test(text)) return "Vino Tinto";
  if (/white wine|vino blanco/.test(text)) return "Vino Blanco";
  if (/soft drink|soda|refresco|cola|limonada/.test(text)) return "Refrescos";
  if (/gin|ginebra/.test(text)) return "Ginebra";
  if (/rum|ron/.test(text)) return "Ron";
  if (/whisk|whisky|bourbon/.test(text)) return "whisky";
  if (/tinto de verano/.test(text)) return "Tinto de Verano";
  return "Varios";
}
function productResponse(product) {
  return {
    nombre: String(product.nombre || "").slice(0, 120),
    marca: String(product.marca || "").slice(0, 100),
    categoria: CATEGORIES.includes(product.categoria) ? product.categoria : normalizeCategory(product.categoria),
    formato: String(product.formato || "").slice(0, 80)
  };
}
async function lookupBarcode(code) {
  if (!/^\d{6,18}$/.test(code)) throw new Error("El código debe contener entre 6 y 18 cifras.");
  const url = "https://world.openfoodfacts.org/api/v2/product/" + encodeURIComponent(code) + ".json?fields=product_name,product_name_es,brands,quantity,product_quantity,product_quantity_unit,categories_tags,code";
  const response = await fetch(url, { headers: { "User-Agent": "GestionRestaurante/1.0 (barcode lookup)" } });
  if (!response.ok) throw new Error("El catálogo de productos no está disponible temporalmente.");
  const data = await response.json();
  if (data.status !== 1 || !data.product) throw new Error("No se ha encontrado ese código en el catálogo. Puedes completar la ficha manualmente.");
  const p = data.product;
  const rawCategory = Array.isArray(p.categories_tags) ? p.categories_tags.join(" ") : "";
  const quantity = String(p.quantity || "").trim();
  return productResponse({
    nombre: p.product_name_es || p.product_name || "",
    marca: p.brands || "",
    categoria: normalizeCategory(rawCategory),
    formato: quantity
  });
}
async function analyzeImage(body, env) {
  if (!env.GEMINI_API_KEY) throw new Error("El servicio de reconocimiento visual no tiene configurada su clave.");
  const mimeType = body.mimeType || "image/jpeg";
  const imageBase64 = body.imageBase64 || body.imagen;
  if (!["image/jpeg","image/png","image/webp"].includes(mimeType) || typeof imageBase64 !== "string" || imageBase64.length > 11000000) {
    throw new Error("Imagen no válida. Usa JPG, PNG o WebP de menos de 8 MB.");
  }
  const prompt = `Identifica la bebida o envase de la fotografía. Devuelve únicamente JSON válido con name, brand, category y formatLabel. category debe ser exactamente una de: ${CATEGORIES.join(", ")}. No inventes datos ilegibles. Si no puedes identificarlo con seguridad, usa Varios y deja los campos desconocidos vacíos.`;
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }, { inline_data: { mime_type: mimeType, data: imageBase64 } }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" }, brand: { type: "STRING" },
          category: { type: "STRING", enum: CATEGORIES }, formatLabel: { type: "STRING" }
        },
        required: ["name","brand","category","formatLabel"]
      }, maxOutputTokens: 400 }
    })
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result?.error?.message || "El servicio de reconocimiento visual no está disponible.");
  const raw = result?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
  const parsed = JSON.parse(raw.replace(/^```json\s*/i, "").replace(/\s*```$/, ""));
  return productResponse({
    nombre: parsed.name, marca: parsed.brand, categoria: parsed.category, formato: parsed.formatLabel
  });
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = cors(origin);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method === "GET" && new URL(request.url).pathname === "/health") {
      return Response.json({ ok: true, service: "CONTROL RESTAURANTE · reconocimiento de bebidas" }, { headers });
    }
    if (request.method !== "POST") return Response.json({ ok: false, error: "Método no permitido." }, { status: 405, headers });
    if (!ALLOWED_ORIGINS.has(origin)) return Response.json({ ok: false, error: "Origen no autorizado." }, { status: 403, headers });
    try {
      const body = await request.json();
      let producto;
      if (typeof body.codigo === "string" && body.codigo.trim()) {
        producto = await lookupBarcode(body.codigo.trim());
      } else {
        producto = await analyzeImage(body, env);
      }
      if (!producto.nombre) throw new Error("No se ha podido identificar el producto. Completa la ficha manualmente.");
      return Response.json({ ok: true, producto }, { headers });
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo analizar el producto.";
      const status = /no se ha encontrado|no se ha podido identificar|código debe/.test(message) ? 404 : 502;
      return Response.json({ ok: false, error: message }, { status, headers });
    }
  }
};
