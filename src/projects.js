// The portfolio. Edit this file to change what the Work section shows.
// `url` is the live link; leave it empty to show "Live demo on request".

export const PROJECTS = [
  {
    id: "concierge",
    name: "AI Customer Concierge",
    type: "AI · SaaS platform",
    tagline: "A white-label AI support assistant for any business.",
    description:
      "A multi-tenant SaaS where every business gets its own branded AI assistant. It reads the business's whole website and PDFs, answers customers in English or Arabic, never invents details, and hands the conversation to a human when it matters. Businesses run everything from an admin portal; the owner rules the platform from a master console.",
    features: [
      "Learns from your website and PDFs (retrieval-augmented AI)",
      "Bilingual English / Arabic, detected automatically",
      "Escalates to a human, captures leads, takes orders in chat",
      "Installs with one line of code, fully on-brand",
      "Admin portal for businesses, master console for the owner",
    ],
    stack: ["Node.js", "TypeScript", "Postgres + pgvector", "Gemini", "Groq", "Vercel"],
    url: "https://ai-customer-support-psi-lilac.vercel.app/",
    images: { main: "/work/concierge-dark.jpg", alt: "/work/concierge-light.jpg", extra: "/work/concierge-console.jpg" },
    accent: ["#4f46e5", "#8b5cf6"],
    layout: "screens",
  },
  {
    id: "studio",
    name: "AI Advertising Studio",
    type: "AI · Creative tools",
    tagline: "Upload a product. Get a whole ad campaign.",
    description:
      "An AI marketing studio for product brands. From a single product photo it writes the copy, designs ready-to-post ads in every format, plans full campaigns, runs AI photoshoots and removes backgrounds, all on-brand thanks to a saved brand kit. Credits, roles and an owner console keep it running as a business.",
    features: [
      "Ad creatives in every format from one product photo",
      "Campaign strategy and playbooks written by AI",
      "AI photoshoots and a background remover",
      "Brand kit: colours, fonts and tone applied everywhere",
      "Credits, roles and an owner console",
    ],
    stack: ["Next.js", "React", "Supabase", "Gemini", "Tailwind", "Vercel"],
    // TODO: set the studio's live address
    url: "https://ai-product-marketing-help-r1vt.vercel.app/",
    images: { gallery: ["/work/coffee.webp", "/work/serum-portrait.webp", "/work/shoot-water.webp", "/work/buds.webp", "/work/candle.webp", "/work/shoot-travertine.webp"] },
    accent: ["#a855f7", "#f97316"],
    layout: "gallery",
  },
  {
    id: "boutique",
    name: "Chocolate Boutique",
    type: "E-commerce · 3D",
    tagline: "Luxury e-commerce for an Alexandria chocolatier.",
    description:
      "A premium storefront that feels like walking into the shop. Visitors drag, rotate and unwrap a real-time 3D chocolate bar, build their own gift box and order in English or Arabic. Behind it, an orders API and admin panel run the business, and the AI Concierge can place orders into it directly.",
    features: [
      "Interactive 3D chocolate bar: drag, rotate, unwrap",
      "Build-your-own box and curated gifting",
      "English / Arabic with full right-to-left layout",
      "Real checkout backed by an orders API and admin",
    ],
    stack: ["Three.js", "WebGL", "JavaScript", "TypeScript API", "Postgres", "Vercel"],
    url: "https://chocolate-boutique.vercel.app/#/",
    images: { main: "/work/boutique-hero.jpg" },
    accent: ["#b8864b", "#7c2d12"],
    layout: "single",
  },
];
