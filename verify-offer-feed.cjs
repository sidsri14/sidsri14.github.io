const fs = require("fs");

const files = [
  "offers.json",
  "llms.txt",
  "implementation-packages.html",
  "index.html",
  "verification.html",
  "request-work.html",
  "checkout-audit.html",
  "fee-math-calculator.html",
  "sitemap.xml",
];
for (const file of files) {
  const bytes = fs.readFileSync(file);
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    throw new Error(`BOM in ${file}`);
  }
}

const feed = JSON.parse(fs.readFileSync("offers.json", "utf8"));
if (feed.itemListElement.length !== 8) throw new Error("offer count is not 8");
if (feed.requestUrl !== "https://sidsri14.github.io/request-work.html") {
  throw new Error("offer feed does not declare the request URL");
}
if (!feed.contact || feed.contact.email !== "sidsri1502@gmail.com") {
  throw new Error("offer feed does not declare the contact email");
}
const FREE_TOOL = "https://sidsri14.github.io/checkout-audit.html";
if (feed.freeToolUrl !== FREE_TOOL) {
  throw new Error("offer feed does not declare the free checker URL");
}
const FEE_TOOL = "https://sidsri14.github.io/fee-math-calculator.html";
if (feed.feeCalculatorUrl !== FEE_TOOL) {
  throw new Error("offer feed does not declare the free fee calculator URL");
}
const urls = feed.itemListElement.map(item => item.offers.url);
for (const url of urls) {
  if (!url.startsWith("https://contra.com/")) throw new Error(`bad URL: ${url}`);
}
const alternateUrls = feed.itemListElement
  .map(item => item.alternateUrl)
  .filter(Boolean);
for (const url of alternateUrls) {
  if (!url.startsWith("https://contra.com/")) throw new Error(`bad alternate URL: ${url}`);
}

const llms = fs.readFileSync("llms.txt", "utf8");
for (const url of [...urls, ...alternateUrls, feed.requestUrl, FREE_TOOL, FEE_TOOL]) {
  if (!llms.includes(url)) throw new Error(`llms.txt missing: ${url}`);
}

const html = fs.readFileSync("implementation-packages.html", "utf8");
if (!html.includes("offers.json") || !html.includes("llms.txt") ||
    !html.includes("request-work.html") || !html.includes("checkout-audit.html") ||
    !html.includes("fee-math-calculator.html")) {
  throw new Error("storefront does not link the feed, request page and free tools");
}

const request = fs.readFileSync("request-work.html", "utf8");
const packageSelect = request.match(/<select\b[^>]*\bid="package"[^>]*>([\s\S]*?)<\/select>/);
if (!packageSelect) throw new Error("request page has no package selector");
const requestPackages = [...packageSelect[1].matchAll(/<option\b[^>]*value="([^"]*)"[^>]*>([^<]*)<\/option>/g)];
for (const item of feed.itemListElement) {
  const label = `${item.name} — ${item.offers.priceCurrency} ${item.offers.price}`;
  const matches = requestPackages.filter(option => option[1] === label && option[2] === label);
  if (matches.length !== 1) throw new Error(`request page must list this offer exactly once: ${label}`);
}
if (requestPackages.length !== feed.itemListElement.length + 1) {
  throw new Error("request page must list the advertised offers and one custom-scope option");
}
if (!request.includes("mailto:sidsri1502@gmail.com")) {
  throw new Error("request page does not open an email");
}
if (/<script[^>]+src=/.test(request) || /<form[^>]+action=/.test(request)) {
  throw new Error("request page uses an external script or form endpoint");
}

const PAYMENT_LINKS = [
  "https://contra.com/payment-link/Lwo3Xem4-web3-starter-ci-green-deterministic-test-harness",
  "https://contra.com/payment-link/TvcMvVpE-extend-open-source-one-bounded-issue-regression-test-pr",
  "https://contra.com/payment-link/YtsJdAeL-checkout-link-consistency-gate-offline-ci-fix",
  "https://contra.com/payment-link/AxkJHPK2-atomic-token-budget-reservation-retrofit-bull-mq",
  "https://contra.com/payment-link/emMQcx5Z-token-2022-starter-ci-and-fee-math-repair",
  "https://contra.com/payment-link/ftNK8ixa-multi-repo-ci-reliability-sprint-up-to-5-repos",
  "https://contra.com/payment-link/MMxTH8I0-one-repo-security-hygiene-pass",
  "https://contra.com/payment-link/EisZeHf3-security-header-csp-review-fixed-fee-dollar49",
];
for (const url of PAYMENT_LINKS) {
  if (!html.includes(url)) throw new Error(`storefront missing payment link: ${url}`);
  if (!llms.includes(url)) throw new Error(`llms.txt missing payment link: ${url}`);
}

const products = feed.digitalProducts || [];
if (products.length !== 1) throw new Error("digital product count is not 1");
const product = products[0];
if (product.offers.price !== "29" || product.offers.priceCurrency !== "USD") {
  throw new Error("digital product price is not the advertised USD 29");
}
const indexHtml = fs.readFileSync("index.html", "utf8");
if (!indexHtml.includes(PAYMENT_LINKS[6])) {
  throw new Error("index.html missing one-repo security hygiene payment link");
}
for (const url of [product.url, product.offers.url]) {
  if (!url.startsWith("https://contra.com/")) throw new Error(`bad digital product URL: ${url}`);
  if (!llms.includes(url)) throw new Error(`llms.txt missing digital product URL: ${url}`);
  if (!html.includes(url)) throw new Error(`storefront missing digital product URL: ${url}`);
  if (!indexHtml.includes(url)) throw new Error(`index.html missing digital product URL: ${url}`);
}

for (const [file, source, expectProduct] of [
  ["implementation-packages.html", html, true],
  ["index.html", indexHtml, false],
]) {
  const match = source.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!match) throw new Error(`${file} missing inline JSON-LD`);
  let ld;
  try {
    ld = JSON.parse(match[1]);
  } catch (error) {
    throw new Error(`${file} has invalid JSON-LD: ${error.message}`);
  }
  const graph = ld["@graph"];
  if (!Array.isArray(graph)) throw new Error(`${file} JSON-LD has no @graph`);
  const catalog = graph.find(node => node["@type"] === "OfferCatalog");
  if (!catalog) throw new Error(`${file} JSON-LD has no OfferCatalog`);
  if (catalog.itemListElement.length !== 8) throw new Error(`${file} JSON-LD offer count is not 8`);
  for (const url of urls) {
    if (!source.includes(url)) throw new Error(`${file} missing checkout link: ${url}`);
  }
  const hasProduct = graph.some(node => node["@type"] === "Product");
  if (hasProduct !== expectProduct) throw new Error(`${file} JSON-LD product state is wrong`);
  if (expectProduct) {
    const ldProduct = graph.find(node => node["@type"] === "Product");
    if (ldProduct.offers.url !== product.offers.url) {
      throw new Error("JSON-LD product checkout does not match feed");
    }
  }
}

const checker = fs.readFileSync("checkout-audit.html", "utf8");
if (!checker.includes(PAYMENT_LINKS[2])) {
  throw new Error("free checker does not link its direct payment path");
}
if (!checker.includes("PRODUCT_MISMATCH") || !checker.includes("PRICE_MISMATCH")) {
  throw new Error("free checker does not contain the audit rules");
}
if (!checker.includes(FREE_TOOL.replace("https://sidsri14.github.io/", ""))) {
  throw new Error("free checker cannot link to itself");
}
if (/<script[^>]+src=/.test(checker) || /<form[^>]+action=/.test(checker) ||
    /\bfetch\s*\(|XMLHttpRequest|navigator\.sendBeacon/.test(checker)) {
  throw new Error("free checker makes a network request or uses a form endpoint");
}
for (const gate of ["wallet", "captcha", "KYC"]) {
  if (!checker.includes(gate)) throw new Error(`free checker omits gate disclosure: ${gate}`);
}

const feeTool = fs.readFileSync("fee-math-calculator.html", "utf8");
if (!feeTool.includes("half-up") || !feeTool.includes("basis points")) {
  throw new Error("free fee calculator does not state its rounding rule");
}
if (!feeTool.includes(PAYMENT_LINKS[4])) {
  throw new Error("free fee calculator does not link its direct payment path");
}
if (/<script[^>]+src=/.test(feeTool) || /<form[^>]+action=/.test(feeTool) ||
    /\bfetch\s*\(|XMLHttpRequest|navigator\.sendBeacon/.test(feeTool)) {
  throw new Error("free fee calculator makes a network request or uses a form endpoint");
}
for (const gate of ["wallet", "captcha", "KYC"]) {
  if (!feeTool.includes(gate)) throw new Error(`free fee calculator omits gate disclosure: ${gate}`);
}

const sitemap = fs.readFileSync("sitemap.xml", "utf8");
for (const url of ["offers.json", "llms.txt", "request-work.html", "checkout-audit.html", "fee-math-calculator.html", "verification.html"]) {
  if (!sitemap.includes(url)) throw new Error(`sitemap does not include: ${url}`);
}

const verificationHtml = fs.readFileSync("verification.html", "utf8");
for (const [file, source, canonical] of [
  ["index.html", indexHtml, "https://sidsri14.github.io/"],
  ["implementation-packages.html", html, "https://sidsri14.github.io/implementation-packages.html"],
  ["verification.html", verificationHtml, "https://sidsri14.github.io/verification.html"],
]) {
  if (!source.includes(`rel="canonical" href="${canonical}"`)) {
    throw new Error(`${file} missing canonical URL`);
  }
  if (!source.includes(`property="og:url" content="${canonical}"`)) {
    throw new Error(`${file} missing Open Graph URL`);
  }
}

const allText = files.map(file => fs.readFileSync(file, "utf8")).join("\n");
for (const match of allText.matchAll(/https:\/\/github\.com\/[^\s"'<>\)]+/g)) {
  const pathname = new URL(match[0]).pathname;
  if (pathname.split("/").includes("commit") &&
      !/^\/[^/]+\/[^/]+\/commit\/[^/]+$/.test(pathname)) {
    throw new Error(`GitHub commit proof URL must include owner and repository: ${match[0]}`);
  }
}
for (const bad of ["203 passing", "227 passing", "$203", "$227"]) {
  if (allText.includes(bad)) throw new Error(`superseded figure present: ${bad}`);
}
if (/\b(159|203|227)\b/.test(allText)) {
  throw new Error("public discovery files cite an attestation-pending or uncited figure");
}

console.log("PASS: 8 offers with matching request options, GitHub commit URL structure, 8 direct payment links, 1 purchasable digital product with direct checkout, valid inline JSON-LD on both discovery pages, canonical + Open Graph URLs and sitemap proof page, 2 free browser-only tools, no-signup email request page, no external form/script, no BOM, no superseded figures");
